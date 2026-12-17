// CloudTune · yind473-wq/cloudtune (MIT) — see LICENSES.txt
(() => {
'use strict';
const official=new Set(['music.163.com','y.music.163.com','m.music.163.com']);
const canonical=id=>'https://music.163.com/song?id='+id;
const outer=id=>'https://music.163.com/song/media/outer/url?id='+id+'.mp3';
const audioExt=/\.(mp3|wav|flac|m4a|ogg|aac|opus|webm)$/i;
function httpsUrl(value){const u=new URL(value.trim());if(u.protocol!=='https:'||u.username||u.password)throw Error('仅支持不包含账号凭据的 HTTPS 链接。');return u}
function songId(value){try{const u=httpsUrl(value);if(!official.has(u.hostname))return null;const route=new URL(u.hash.startsWith('#/')?u.hash.slice(1):u.pathname+u.search,'https://music.163.com');if(route.origin!=='https://music.163.com'||!/^\/(?:m\/)?song(?:\/(?:media\/outer\/url|\d+))?\/?$/.test(route.pathname))return null;const m=(route.searchParams.get('id')||route.pathname.match(/\/(\d+)\/?$/)?.[1]||'').match(/^(\d{1,20})(?:\.mp3)?$/);return m?m[1]:null}catch{return null}}
function parse(text){const ids=new Set(),shorts=new Set(),audio=new Set();for(const token of text.match(/https?:\/\/[^\s<>"'，。；、）]+/gi)||[]){try{const u=httpsUrl(token.replace(/[)\]}.,;]+$/,''));const id=songId(u.href);if(id)ids.add(id);else if(u.hostname==='163cn.tv'&&/^\/[A-Za-z0-9_-]{1,64}\/?$/.test(u.pathname))shorts.add(u.href);else if(audioExt.test(u.pathname)&&!official.has(u.hostname))audio.add(u.href)}catch{}}for(const line of text.split(/\n/)){if(/^\d{1,20}$/.test(line.trim()))ids.add(line.trim())}return{ids:[...ids].slice(0,100),shorts:[...shorts].slice(0,20),audio:[...audio].slice(0,100)}}
function shortTitle(text,url,total){const lines=text.split(/\n/);const i=lines.findIndex(l=>l.includes(url));let m=(lines[i]||'').match(/分享\s*(.*?)\s*的单曲\s*《([^》]+)》/);if(!m&&i>0)m=lines[i-1].match(/分享\s*(.*?)\s*的单曲\s*《([^》]+)》/);if(!m&&total===1)m=text.match(/分享\s*(.*?)\s*的单曲\s*《([^》]+)》/);return m?{artist:m[1].trim(),song:m[2].trim()}:null}

window.CloudTune=Object.freeze({parse,songId,shortTitle,canonical,outer,httpsUrl});
})();
