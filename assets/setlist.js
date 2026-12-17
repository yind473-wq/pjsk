// Original four-lane arrangements for the two recordings in this package.
// Each phrase is a bar of eight eighth notes. A period is a rest,
// a dash sustains, A-D are up flicks, a-d are down, X/Y are chords.
(() => {
  'use strict';
  const sets = [
    ['0...3...', '1.2.0...', '3...2.1.', '0--.3...', '1...3.0.', '2.1.3...', '0.3.1.2.', '3--.0.2.'],
    ['0.2.1.3.', '1.32.0.2', '3--.1.0.', '2.1.3.A.', '3.1.02.1', '0.2.1-.3', '1.30.2.0', '2.1.X...'],
    ['021.302.', '1302.1.D', '2-.03.12', 'X.1.20.3', '310.2310', '1.20.3a.', 'X.120.3.', '2.10Y.D.']
  ];
  const hooks = [
    ['0.2.1.3.', '1.2.0--.', '3.1.2.0.', '2.0.3--.'],
    ['X.12.3.1', '3.02.1.D', '2.01.3.0', '1--.2.X.'],
    ['X.1203.2', '1.30Y.0D', '3120.213', '0-.21.X.', 'Y.0.3120', '2.103.1d', '03.120.3', 'X.12X.A.']
  ];
  const quiet = [
    ['0----...', '2...1...', '3----...', '1...2...'],
    ['0---..2.', '1.3.2--.', '3---..1.', '2.0.1--.'],
    ['0---.23.', '1.32.0--', '3---.10.', '2.01.3--']
  ];
  const library = [
    {id:'freely', title:'FREELY TOMORROW', artist:'Mitchie M feat. 初音ミク', bpm:129,
     shift:414, duration:239.126, start:14, bars:124, cue:66.25, cover:1,
     source:'https://commons.wikimedia.org/wiki/File:Freely_Tomorrow.ogg',
     license:'CC BY 3.0', licenseURL:'https://creativecommons.org/licenses/by/3.0/',
     credit:'词 ЯIRE、Mitchie M · 曲 Mitchie M · Commons MP3 转码，本站独立配谱',
     hooks:[[14,46],[142,170],[174,206],[278,306],[310,338],[374,438],[470,510]],
     quiet:[[438,470]], breaks:[170,306,338]},
    {id:'rhythm', title:'HYAK · RHYTHM', artist:'DURU-AI', bpm:180,
     shift:0, duration:160, start:16, bars:115, cue:69.333, cover:2,
     source:'https://github.com/uncle-sheepsky/duru-ai-cc0-bgm',license:'CC0 1.0',
     licenseURL:'https://creativecommons.org/publicdomain/zero/1.0/',
     credit:'DURU-AI · hyak-ep1-rhythm · 原创电子乐加曲，本站独立配谱',
     hooks:[[32,96],[128,160],[208,272],[304,336],[384,476]],
     quiet:[[160,192],[336,368]], breaks:[]}
  ];
  function chart(song, level) {
    const notes = [], beat = 60/song.bpm;
    function add(b, lane, length=0, flick) {
      const n={time:+(song.shift/1000+b*beat).toFixed(5),lane,len:+(beat*length).toFixed(5)};
      if(flick)n.flick=flick;
      notes.push(n);
    }
    if (song.id==='freely') { add(10,1,1.5); add(12,2,1.5); }
    else { add(4,0,2); add(8,3,2); add(12,1); add(14,2); }
    for (let bar=0; bar<song.bars; bar++) {
      const start=song.start+bar*4;
      const here=([a,b])=>start>=a&&start<b;
      const hook=song.hooks.find(here), rest=song.quiet.find(here);
      const bank=(rest?quiet:hook?hooks:sets)[level];
      const k=hook?(start-hook[0])/4:rest?(start-rest[0])/4:bar+Math.floor(bar/8)*3;
      let phrase=bank[k%bank.length];
      if(song.breaks.includes(start))phrase='1----...';
      if(bar===song.bars-1)phrase=['0.3.1--.','1.3.0.D.','12.30.X.'][level];
      const mirror=(Math.floor(k/4)+Math.floor(bar/16))%2;
      for(let i=0;i<8;i++) {
        const c=phrase[i], b=start+i/2;
        if(c==='.'||c==='-')continue;
        if(c==='X'||c==='Y'){const l=c==='X'?0:1;add(b,l);add(b,3-l);continue}
        const dir=/[a-d]/i.test(c)?(c===c.toUpperCase()?'up':'down'):null;
        const lane=dir?'ABCD'.indexOf(c.toUpperCase()):Number(c);
        let hold=0;
        while(phrase[i+1+hold]==='-')hold++;
        add(b,mirror?3-lane:lane,hold/2,dir);
      }
    }
    if(song.id==='freely')add(510,2);
    else add(476,0);
    return notes;
  }
  window.StarSet = {library,chart};
})();
