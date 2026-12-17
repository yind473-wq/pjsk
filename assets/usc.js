// Universal Sekai Chart v2 → Star Party. No file access, storage or requests.
(() => {
  'use strict';
  const LIMIT = 50000;
  const isNumber = Number.isFinite;

  // Map beats to song seconds. Only BPM events affect time. A USC
  // timeScaleGroup changes the visual scroll speed, never the hit time.
  function clock(events) {
    if (!events.length) throw Error('USC 谱面缺少 BPM 事件，无法确定节拍。');
    events.sort((a, b) => a.beat - b.beat);
    const segments = [];
    for (const {beat, bpm} of events) {
      if (!isNumber(bpm) || bpm <= 0 || !isNumber(60 / bpm)) {
        throw Error('USC 谱面的 BPM 必须是有效的正数。');
      }
      const last = segments[segments.length - 1];
      // The last BPM at a beat wins, including at beat zero.
      if (last && beat === last.beat) {
        last.bpm = bpm;
        continue;
      }
      const sec = last ? last.sec + (beat - last.beat) * (60 / last.bpm) : 0;
      if (!isNumber(sec)) throw Error('USC 谱面的节拍范围过大。');
      segments.push({beat, bpm, sec});
    }
    function segmentAt(beat) {
      let lo = 0, hi = segments.length;
      while (hi - lo > 1) {
        const mid = (lo + hi) >>> 1;
        if (segments[mid].beat <= beat) lo = mid;
        else hi = mid;
      }
      return segments[lo];
    }
    function seconds(beat) {
      const part = segmentAt(beat);
      return part.sec + (beat - part.beat) * (60 / part.bpm);
    }
    const zero = seconds(0);
    return {bpm: segmentAt(0).bpm, at: beat => seconds(beat) - zero};
  }

  function convert(documentObject, durationSeconds, offsetMs = 0) {
    const usc = documentObject?.usc;
    if (documentObject?.version !== 2 || !Array.isArray(usc?.objects)) {
      throw Error('请选择 USC v2 谱面文件。可在制谱器中导出 .usc 后重试。');
    }
    if (!isNumber(durationSeconds) || durationSeconds <= 0) {
      throw Error('无法读取音频时长，请重新选择可播放的音乐文件。');
    }
    const offset = usc.offset === undefined ? 0 : usc.offset;
    const shift = isNumber(offset) && isNumber(offsetMs) ? offset * 1000 + offsetMs : NaN;
    if (!isNumber(shift)) throw Error('USC 谱面偏移或校准值无效。');
    if (usc.objects.length > 150000) throw Error('USC 谱面对象过多，请分段导出。');

    const tempos = [];
    for (const item of usc.objects) {
      if (!item || typeof item.type !== 'string') throw Error('USC 谱面中存在无效对象。');
      if (item.type === 'bpm') {
        if (!isNumber(item.beat)) throw Error('USC 谱面的变速事件缺少有效拍点。');
        tempos.push(item);
      }
    }
    const tempo = clock(tempos);
    function timeOf(beat) {
      if (!isNumber(beat)) throw Error('USC 音符缺少有效拍点。');
      const seconds = tempo.at(beat) + shift / 1000;
      if (!isNumber(seconds)) throw Error('USC 音符时间无效，请检查拍点和 BPM。');
      // Normalize calculation noise at chord and audio boundaries.
      return Math.round(seconds * 1e6) / 1e6;
    }

    let skipped = 0, slides = 0, connections = 0;
    const candidates = [];
    for (const item of usc.objects) {
      const hold = item.type === 'slide';
      if (!hold && item.type !== 'single') {
        if (!['bpm', 'timeScaleGroup', 'guide'].includes(item.type)) skipped++;
        continue;
      }
      let start = item, end = item;
      if (hold) {
        const points = item.connections;
        if (!Array.isArray(points) || points.length < 2 ||
            points[0]?.type !== 'start' || points[points.length - 1]?.type !== 'end') {
          throw Error('USC 滑条缺少起点或终点，请检查谱面。');
        }
        connections += points.length;
        if (connections > 250000) throw Error('USC 滑条节点过多，请分段导出。');
        start = points[0];
        end = points[points.length - 1];
        if (!isNumber(end.beat) || end.beat <= start.beat) {
          throw Error('USC 滑条的结束拍点必须晚于起点。');
        }
      }
      if (!isNumber(start.lane)) throw Error('USC 音符缺少有效的轨道位置。');
      // A moving slide becomes one hold on its starting lane, including
      // slides with a flick tail. A trace becomes a normal tap.
      const time = timeOf(start.beat);
      if (time < 0 || time >= durationSeconds) {
        skipped++;
        continue;
      }
      const stop = hold ? Math.min(durationSeconds, timeOf(end.beat)) : time;
      let len = stop - time;
      if (time + len > durationSeconds) len = Math.max(0, len - 1e-9);
      const note = {time, lane: start.lane, len};
      if (!hold && start.direction != null) {
        if (!['up', 'left', 'right', 'none', 'down'].includes(start.direction)) {
          throw Error('USC 谱面含有无法识别的滑动方向。');
        }
        note.flick = ['left', 'down'].includes(start.direction) ? 'down' : 'up';
      }
      candidates.push(note);
    }
    if (!candidates.length) {
      if (skipped) throw Error('没有可用的 USC 音符，请检查音频版本、谱面偏移和音符类型。');
      throw Error('这份 USC 谱面没有可玩的单点或滑条。');
    }

    // Reserve each chord as a group. Pick nearby free lanes and then
    // preserve left-to-right order, even when two taps share a target.
    const notes = [], busyUntil = [-Infinity, -Infinity, -Infinity, -Infinity];
    candidates.sort((a, b) => a.time - b.time || a.lane - b.lane);
    for (let i = 0; i < candidates.length;) {
      const time = candidates[i].time;
      let j = i + 1;
      while (j < candidates.length && candidates[j].time === time) j++;
      const free = [0, 1, 2, 3].filter(lane => time - busyUntil[lane] >= 0.05);
      const selected = [];
      for (let k = i; k < j && free.length; k++) {
        const pos = Math.max(0, Math.min(3, (candidates[k].lane + 6) / 3 - 0.5));
        let best = 0;
        for (let n = 1; n < free.length; n++) {
          if (Math.abs(free[n] - pos) <= Math.abs(free[best] - pos)) best = n;
        }
        selected.push(free.splice(best, 1)[0]);
      }
      selected.sort((a, b) => a - b);
      skipped += j - i - selected.length;
      for (let n = 0; n < selected.length; n++) {
        const note = candidates[i + n];
        note.lane = selected[n];
        busyUntil[note.lane] = time + note.len;
        if (note.len > 0) slides++;
        notes.push(note);
        if (notes.length > LIMIT) throw Error('转换后超过 50000 个音符，请分段导出。');
      }
      i = j;
    }
    return {notes, bpm: tempo.bpm, shift, skipped, slides};
  }

  window.StarUSC = { convert };
})();
