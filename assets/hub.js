// UI and playback bridge. Song bytes are decoded locally and never posted.
window.StarHub = function StarHub(game) {
  'use strict';
  const {library,chart}=window.StarSet;
  const cloud=window.CloudTune;
  const $=id=>document.getElementById(id);
  const labels=['轻松','标准','困难'];
  const time=sec=>Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0');
  let selected=0, tier=1, cancel=null, stopPreview=null, revision=0, loading=false;
  let audioCache=null;
  const idFor=(song,mode)=>'setlist-'+song.id+'-'+mode;
  const assetKeys={freely:'sha384-N6ts3LZfBDJ/ySjU3RNkg69Z0dFLp8+jmWOzkBTUrfEmGPrBZSHrHC6P1v+uu52k',rhythm:'sha384-b25oOslT+MpnxzNO8Prgb14OvCiN7dArxXFxpbpy3Ccr7bVZ4J4J45vvzT9a2xJh'};
  const icon=(name)=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="${{
    play:'M6 3v18l15-9z', listen:'M2 12a10 10 0 0 1 20 0v6a2 2 0 0 1-2 2h-4v-9h4a8 8 0 0 0-16 0h4v9H4a2 2 0 0 1-2-2z',
    add:'M10.5 3h3v7.5H21v3h-7.5V21h-3v-7.5H3v-3h7.5z',
    file:'M4 2h10l6 6v14H4zm9 2v5h5zm-2 8v3H8v2h3v3h2v-3h3v-2h-3v-3z'
  }[name]}"/></svg>`;
  function reset(){
    revision++; cancel?.abort(); cancel=null; loading=false;
    stopPreview?.(); stopPreview=null;
  }
  function leave(){
    if(loading && $('hEnter')?.dataset.saving) return;
    reset(); audioCache=null; game.home();
  }
  function message(text,err=false) {
    const node=$('hStatus'); if(!node)return;
    node.textContent=text; node.classList.toggle('bad',err);
  }
  function busy(state){
    loading=state;
    document.querySelectorAll('#box.cloudBox :is(button,input,textarea,select):not(#back)').forEach(el=>el.disabled=state);
    if(!state && $('hPreview'))$('hPreview').innerHTML=icon('listen')+'试听';
    if(!state && $('hImport'))syncForm();
  }
  function shell(tab,body) {
    reset();
    game.show(`<div class="hub">
      <div class="hTabs"><button id="hList" aria-pressed="${tab===0}">精选曲目</button><button id="hCloud" aria-pressed="${tab===1}">CloudTune 导入</button><button id="hMine">我的曲目</button></div>
      ${body}
      <div id="hStatus" role="status" aria-live="polite"></div>
    </div>`,leave);
    $('hList').onclick=open;
    $('hCloud').onclick=form;
    $('hMine').onclick=()=>{reset();audioCache=null;game.library()};
  }
  function levels(index) {
    return `<div class="hLevels" aria-label="谱面难度">${labels.map((t,k)=>`<button data-level="${k}" aria-pressed="${index===k}">${t}</button>`).join('')}</div>`;
  }
  function bindLevels(onchange){
    const nodes=[...document.querySelectorAll('.hLevels button')];
    nodes.forEach((btn,k)=>btn.onclick=()=>{
      nodes.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===k)));
      tier=k;onchange();
    });
  }
  function art(k) {
    return `<span class="hArt cover${k}" aria-hidden="true"><span>${['F/T','H!','25'][k]}</span></span>`;
  }
  function open(){
    shell(0,`<div class="hCatalog">
      <div class="hSongs">
      ${[...library,{title:'25時の情熱',artist:'Nightcord at 25:00 × KAITO'}].map((s,k)=>`
      <button class="hSong" aria-pressed="${selected===k}">${art(k)}<span><b>${s.title}</b><small>${s.artist}</small></span></button>`).join('')}
      </div>
      <section id="hDetail"></section>
    </div>`);
    const buttons=[...document.querySelectorAll('.hSong')];
    buttons.forEach((btn,index)=>btn.onclick=()=>{
      reset();
      if(index===library.length){audioCache=null;game.special();return}
      selected=index;
      buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===selected)));
      detail();
    });
    detail();
  }
  function detail(){
    const song=library[selected];
    $('hDetail').innerHTML=`<div class="hJacket side${selected}">${art(selected)}<div>
      <small>${selected?'BONUS TRACK':'PJSK 收录曲　/　独立编谱'}</small>
      <h3>${song.title}</h3><span>${time(song.duration)}　·　${song.bpm} BPM</span></div></div>
      ${levels(tier)}<div id="hStats"></div>
      <div class="hActions"><button id="hPreview">${icon('listen')}试听</button><button class="hPrimary" id="hPlay">${icon('play')}开始演出</button></div>
      <div class="hAttribution">${song.artist} · <a target="_blank" rel="noopener noreferrer" href="${song.source}">音源 ↗</a> · <a target="_blank" rel="noopener noreferrer" href="${song.licenseURL}">${song.license}</a><br>${song.credit}</div>`;
    function stats(){
      const notes=chart(song,tier);
      const best=String(game.best(idFor(song,tier))).padStart(7,'0');
      $('hStats').innerHTML=`<span><b>${notes.length}</b>音符</span><span><b>${notes.filter(n=>n.len).length}</b>长按</span><span><b>${notes.filter(n=>n.flick).length}</b>滑动</span><span><b>${best}</b>最高分</span>`;
    }
    stats(); bindLevels(stats);
    message('');
    $('hPreview').onclick=()=>featured(song,true);
    $('hPlay').onclick=()=>featured(song,false);
  }
  async function featured(song,preview){
    const stopping=!!stopPreview;
    reset(); busy(false); message('');
    if(stopping&&preview)return;
    const run=revision;
    const ctrl=cancel=new AbortController();
    try{
      const ctx=game.context(); busy(true);
      if(audioCache?.id!==song.id){
        audioCache=null;
        message('正在加载音乐…');
        const res=await fetch('./assets/'+song.id+'.mp3',{integrity:assetKeys[song.id],signal:ctrl.signal,credentials:'omit'});
        if(!res.ok)throw Error();
        const data=await res.arrayBuffer();
        const buf=await ctx.decodeAudioData(data.slice(0));
        if(run!==revision)return;
        if(Math.abs(buf.duration-song.duration)>.5)throw Error();
        audioCache={id:song.id,buf,data};
      }
      const {buf,data}=audioCache;
      message('');busy(false);
      if(preview){
        $('hPreview').textContent='停止试听';
        stopPreview=game.preview(buf,song.cue,()=>{if(run===revision){stopPreview=null;busy(false)}});
      } else {
        await game.enter({id:idFor(song,tier),title:song.title+' · '+labels[tier],cover:song.cover,bpm:song.bpm,
          shift:song.shift,notes:chart(song,tier),data},buf,false);
        audioCache=null;
      }
    }catch(e){
      if(run===revision){busy(false);message('未能载入这首歌，请检查音乐文件和网络后重试。',true)}
    }
  }
  let source=null;
  function form(){
    audioCache=null;source=null;
    shell(1,`<div class="hImport" id="hImport">
      <div class="hFields">
        <label for="hShare">网易云单曲 / 已授权的音频直链</label>
        <div class="hRow"><input id="hShare" type="text" maxlength="4096" placeholder="粘贴分享文本、链接或歌曲 ID" autocomplete="off"><button id="hResolve">识别</button></div>
        <div id="hMeta" class="hHint">可先识别歌曲，再选本地音频。也可直接选文件。</div>
        <div class="hRow"><button id="hChoose">${icon('file')}选择音频</button><span id="hFilename">MP3 / WAV / OGG 等 · 60 MB 内</span></div>
        <input type="file" hidden id="hAudio" accept="audio/*,.mp3,.m4a,.ogg,.flac,.wav,.aac,.opus">
        <label hidden id="hRights"><input type="checkbox" id="hAllow">我有权将此在线音频用于本地演奏</label>
        <label for="hName">曲目名称</label>
        <input id="hName" maxlength="48" placeholder="自动使用歌名或文件名">
      </div>
      <div class="hFields hMode">
        <div class="hRow"><label for="hMode">谱面</label><select id="hMode"><option value="auto">自动制谱</option><option value="usc">同人谱 · USC v2</option></select></div>
        <div id="hAuto">${levels(tier)}<div class="hHint">在本机分析音乐节奏，生成可编辑的四轨谱面。</div></div>
        <div id="hPair" hidden><button id="hChooseChart">${icon('add')}选择 .usc 文件</button><input hidden type="file" id="hChart" accept=".usc,.json">
          <div class="hRow"><label for="hOffset">校准 (ms)</label><input type="number" id="hOffset" min="-60000" max="60000" step="1" value="0"></div>
          <div class="hHint">正值推迟音符。滑条简化为长按，请配对同一剪辑的音频。</div>
        </div>
        <div class="hHint">音乐和谱面保存在本机「我的曲目」，可继续编辑或导出。</div>
        <button class="hPrimary" id="hEnter">${icon('play')}保存并演出</button>
      </div>
    </div>`);
    const input=$('hShare');
    input.oninput=()=>{
      source=null;
      $('hAllow').checked=false;
      $('hMeta').textContent='识别后可查看原曲，或直接选择本地音频。';
      if($('hName').dataset.auto==='cloud')$('hName').value='';
      message('');syncForm();
    };
    input.onkeydown=e=>{if(e.key==='Enter')$('hResolve').click()};
    $('hName').oninput=()=>{delete $('hName').dataset.auto};
    $('hResolve').onclick=resolveShare;
    $('hChoose').onclick=()=>{
      if($('hAudio').files[0]){
        $('hAudio').value='';$('hFilename').textContent='MP3 / WAV / OGG 等 · 60 MB 内';
        if($('hName').dataset.auto==='file')$('hName').value='';
        message('');syncForm();
      }else $('hAudio').click();
    };
    $('hAudio').onchange=()=>{
      const file=$('hAudio').files[0];
      if(!file)return;
      $('hAllow').checked=false;
      $('hFilename').textContent=file.name;
      if(!$('hName').value||$('hName').dataset.auto)autoName(file.name.replace(/\.[^.]+$/,''),'file');
      message('');syncForm();
    };
    $('hMode').onchange=syncForm;
    $('hAllow').onchange=syncForm;
    $('hChooseChart').onclick=()=>$('hChart').click();
    $('hChart').onchange=()=>{$('hChooseChart').textContent=$('hChart').files[0]?.name||'选择 .usc 文件';syncForm()};
    bindLevels(()=>{});
    $('hEnter').onclick=perform;
    syncForm();
  }
  function autoName(name,kind){
    const input=$('hName');
    if(!input.value||input.dataset.auto){
      input.value=name.slice(0,48);input.dataset.auto=kind;
    }
  }
  function syncForm(){
    const local=$('hAudio').files[0], paired=$('hMode').value==='usc';
    $('hRights').hidden=!!local||!source?.audio;
    $('hAuto').hidden=paired;$('hPair').hidden=!paired;
    $('hChoose').innerHTML=icon('file')+(local?'移除音频':'选择音频');
    $('hEnter').disabled=loading||(!local&&(!source?.audio||!$('hAllow').checked))||(paired&&!$('hChart').files[0]);
  }
  function link(label,url){
    const a=document.createElement('a');
    a.href=url;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';
    $('hMeta').append(a);
  }
  async function resolveShare(){
    const text=$('hShare').value.trim(), result=cloud.parse(text);
    const count=result.ids.length+result.shorts.length+result.audio.length;
    if(count!==1){message(count?'每次只导入一首歌曲。':'请粘贴网易云单曲分享、数字 ID 或 HTTPS 音频文件链接。',true);return}
    reset(); const run=revision;
    busy(true);source=null;$('hAllow').checked=false;
    const meta=$('hMeta');meta.textContent='';message('');
    const short=result.shorts[0];
    let id=result.ids[0];
    const title=cloud.shortTitle(text,short||'',1)?.song||text.match(/《([^》]+)》/)?.[1];
    if(short){
      meta.textContent='正在展开短链…';
      const ctrl=cancel=new AbortController();
      const timeout=setTimeout(()=>ctrl.abort(),8500);
      try{
        const code=new URL(short).pathname.split('/')[1];
        const api='/api/resolve?code='+encodeURIComponent(code);
        const urls=location.protocol==='file:'?[]:[api];
        urls.push('https://cloudtune.yind473.workers.dev'+api);
        for(const url of urls) {
          try {
            const r=await fetch(url,{credentials:'omit',signal:ctrl.signal,referrerPolicy:'no-referrer'});
            if(!r.ok)continue;
            const data=await r.json();
            if(/^\d{1,20}$/.test(String(data.id))){id=String(data.id);break}
          } catch {if(ctrl.signal.aborted)break}
        }
      }finally{clearTimeout(timeout)}
      if(revision!==run)return;
    }
    meta.textContent='';
    if(id){
      source={audio:cloud.outer(id)};
      meta.append('网易云 · '+id+'　');link('查看原曲 ↗',cloud.canonical(id));
      message('公开音源可能仅含试听或无法跨域读取。可直接选本地完整版。');
    }else if(result.audio.length){
      source={audio:result.audio[0]};
      const url=new URL(source.audio);
      meta.textContent='音频来源 · '+url.hostname;
    }else{
      link('打开原分享 ↗',short);
      message('短链未展开，可粘贴浏览器中的完整单曲链接或配对本地音频。',true);
    }
    if(!$('hAudio').files.length){
      const fallback=id?'网易云 '+id:source?new URL(source.audio).pathname.split('/').pop().replace(/\.[^.]+$/,''):'';
      autoName(title||fallback,'cloud');
    }
    // Offer an explicitly labelled recording, never substitute it silently.
    const name=(title||'').normalize('NFKC').toLowerCase().split(/\s*[（(]/)[0].trim();
    const found=[...library.map(t=>t.title),'25時の情熱'].findIndex(t=>t.toLowerCase()===name);
    if(found>=0){
      const jump=document.createElement('button');
      jump.id='hMatch';jump.textContent='选择本站同名曲的谱面';
      jump.onclick=()=>{
        reset();
        if(found===library.length) game.special();
        else {selected=found;open()}
      };
      meta.append(document.createElement('br'),jump);
    }
    busy(false);
  }
  const LIMIT=60*1024*1024;
  async function fetchAudio(url,signal) {
    const r=await fetch(cloud.httpsUrl(url),{signal,credentials:'omit',referrerPolicy:'no-referrer',mode:'cors'});
    if(!r.ok||!r.body||/text\/|json|html/i.test(r.headers.get('content-type')||'')||new URL(r.url).protocol!=='https:'){
      await r.body?.cancel();throw Error();
    }
    const reader=r.body.getReader(),parts=[];
    let bytes=0;
    if(Number(r.headers.get('content-length'))>LIMIT){await reader.cancel();throw Error()}
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      bytes+=value.byteLength;
      if(bytes>LIMIT){await reader.cancel();throw Error()}
      parts.push(value);
    }
    return new Blob(parts).arrayBuffer();
  }
  async function perform(){
    if(loading)return;
    const file=$('hAudio').files[0], paired=$('hMode').value==='usc', score=$('hChart').files[0];
    if(!file&&(!source?.audio||!$('hAllow').checked))return;
    const run=++revision,ctrl=cancel=new AbortController();
    const timeout=setTimeout(()=>ctrl.abort(),45000);
    const title=$('hName').value.trim()||'新曲目';
    const offset=$('hOffset').valueAsNumber;
    busy(true);
    try{
      const ctx=game.context();
      if(file?.size>LIMIT)throw Error('音频大于 60 MB，请换用较小的文件。');
      if(paired&&(!score||score.size>10*1024*1024))throw Error('请选择 10 MB 以内的 .usc 谱面。');
      if(paired&&(!Number.isInteger(offset)||Math.abs(offset)>60000))throw Error('校准值应为 ±60000 以内的整数毫秒。');
      message(file?'正在读取本地音乐…':'正在读取已授权的音频…');
      let data,buf;
      try{
        data=file?await file.arrayBuffer():await fetchAudio(source.audio,ctrl.signal);
        if(run!==revision)return;
        buf=await ctx.decodeAudioData(data.slice(0));
      }catch{
        throw Error(file?'该文件无法解码，请选择可播放的 MP3、WAV 等音频。':'在线音源受限、超时或无法读取。请改选本地音频或允许跨域的 HTTPS 直链。');
      }
      if(run!==revision)return;
      if(buf.duration<.4||buf.duration>900)throw Error('请使用时长 0.4 秒至 15 分钟的音乐。');
      message('正在生成四轨谱面…');
      await new Promise(r=>setTimeout(r,30));
      if(run!==revision)return;
      let result;
      if(paired){
        let parsed;
        try{parsed=JSON.parse((await score.text()).replace(/^\uFEFF/,''))}catch{throw Error('谱面无法解析，请选用 USC v2 格式。')}
        if(run!==revision)return;
        result=window.StarUSC.convert(parsed,buf.duration,offset);
      }else result=game.draft(buf,tier);
      const warning=[!file&&buf.duration<65?'在线音频仅 '+time(buf.duration)+'，可能为试听片段。':'',
        result.skipped?'四轨转换会略去 '+result.skipped+' 个超界或冲突音符。':''].filter(Boolean).join('');
      if(warning&&!confirm(warning+'继续保存并演出吗？')){message('已取消，可换用对应版本的音频。');busy(false);return}
      $('hEnter').dataset.saving='1';$('back').disabled=true;
      message('正在保存曲目…');
      await game.enter({...result,title,data},buf,true);
      source=null;
    }catch(e){
      if(run===revision){
        delete $('hEnter').dataset.saving;$('back').disabled=false;
        busy(false);message(e.message||'导入失败，请检查文件。',true);
      }
    }finally{clearTimeout(timeout)}
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&stopPreview){reset();busy(false)}
  });
  return {open};
};

