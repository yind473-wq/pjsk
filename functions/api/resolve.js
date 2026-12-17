async function resolveShort(code,fetcher) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(code)) throw new Error("短链接格式不正确");
  const allowed=new Set(["163cn.tv","music.163.com","y.music.163.com","m.music.163.com"]);
  let u=new URL("https://163cn.tv/"+code);
  for(let hop=0;hop<=5;hop++){
    if(u.protocol!=="https:"||u.username||u.password||u.port||!allowed.has(u.hostname))throw new Error("跳转目标不是受支持的网易云官方 HTTPS 地址");
    if(u.hostname!=="163cn.tv"){
      const route=new URL(u.hash.startsWith("#/")?u.hash.slice(1):u.pathname+u.search,"https://music.163.com");
      if(route.origin==="https://music.163.com"&&/^\/(?:m\/)?song(?:\/\d+)?\/?$/.test(route.pathname)){
        const id=route.searchParams.get("id")||route.pathname.match(/\/(\d+)\/?$/)?.[1];
        if(id&&/^\d{1,20}$/.test(id))return {id,url:"https://music.163.com/song?id="+id};
      }
    }
    if(hop===5)break;
    const r=await fetcher(u.href,{redirect:"manual",credentials:"omit",signal:AbortSignal.timeout(8000),headers:{Accept:"text/html"}});
    const location=r.headers.get("location");
    if(r.body)await r.body.cancel().catch(()=>{});
    if(![301,302,303,307,308].includes(r.status)||!location)throw new Error("官方页面没有提供可读取的歌曲跳转（HTTP "+r.status+"）");
    u=new URL(location,u);
  }
  throw new Error("跳转次数超限");
}
export async function onRequestGet({request}) {
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  const code=new URL(request.url).searchParams.get("code")||"";
  if(!/^[A-Za-z0-9_-]{1,64}$/.test(code))return reply({error:"短链接格式不正确"},400);
  try{return reply(await resolveShort(code,fetch));}
  catch(e){return reply({error:e.name==="TimeoutError"?"网易云跳转请求超时":e.message||"无法展开短链接"},422);}
}

