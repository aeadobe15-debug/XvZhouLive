import {env} from "cloudflare:workers";
import {getChatGPTUser} from "../../chatgpt-auth";
import landIds from "@/lib/land-ids.json";
export const dynamic="force-dynamic";
const ids = new Set<string>(landIds);
const MAX=16*1024*1024;
const key=(id:string)=>'uploads/v1/'+id;
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'cache-control':'private, no-store'}});
const fail=(message:string,status=400)=>json({message},status);
const valid=(id:string)=>/^[0-9a-f-]{36}$/.test(id);
async function identity(req:Request){
 const account=await getChatGPTUser();
 return account?.userId || req.headers.get('oai-authenticated-user-id') || (process.env.NODE_ENV==='development'?'local-studio':null);
}
function guard(req:Request){
 return req.headers.get('x-xz-map')==='1' && req.headers.get('sec-fetch-site')!=='cross-site';
}
async function typeOf(file:File){
 const a=new Uint8Array(await file.slice(0,32).arrayBuffer());
 const start=(...b:number[])=>b.every((v,i)=>a[i]===v);
 const b=String.fromCharCode(...a);
 if (start(255,216,255))return 'image/jpeg';
 if (start(137,80,78,71,13,10,26,10))return 'image/png';
 if (/^GIF8[79]a/.test(b))return 'image/gif';
 if (b.startsWith('RIFF')&&b.slice(8,12)==='WEBP')return 'image/webp';
 if (b.startsWith('RIFF')&&b.slice(8,12)==='WAVE')return 'audio/wav';
 if (b.slice(4,8)==='ftyp'){
  if (/^(avif|avis)/.test(b.slice(8)))return 'image/avif';
  if (/^(heic|heix|mif1|hevc)/.test(b.slice(8)))return null;
  if (/^M4A/.test(b.slice(8))||file.type==='audio/mp4'||/\.m4a$/i.test(file.name))return 'audio/mp4';
  return b.slice(8,12)==='qt  '?'video/quicktime':'video/mp4';
 }
 if (start(26,69,223,163))return file.type.startsWith('audio')?'audio/webm':'video/webm';
 if (b.startsWith('OggS'))return 'audio/ogg';
 if (b.startsWith('ID3')||(a[0]===255&&[251,250,243,242,226,227].includes(a[1])))return 'audio/mpeg';
 return null;
}
interface Stored{ id:string;land:string;creator:string;nickname:string;title:string;story:string;media:string;mime:string;size:number;preview:number;created:number }
const expose=(r:Stored,user:string|null)=>({id:r.id,land:r.land,mine:r.creator===user,nickname:r.nickname,title:r.title,story:r.story,media:r.media,preview:!!r.preview,created:r.created});
export async function GET(req:Request){
 try {
  const db=env.DB!,bucket=env.BUCKET!,user=await identity(req);
  const q=new URL(req.url).searchParams, id=q.get('id');
  if(!id){
    const rows=(await db.prepare('SELECT * FROM works ORDER BY created DESC, id DESC').all<Stored>()).results;
    return json({works:rows.map(w=>expose(w,user)),signed:!!user});
  }
  if(!valid(id))return fail('找不到这份作品',404);
  const row=await db.prepare('SELECT * FROM works WHERE id=?').bind(id).first<Stored>();
  if(!row)return fail('这份作品已移除',404);
  const thumb=q.has('thumb')&&row.preview;
  const range=req.headers.get('range');
  const obj=await bucket.get(key(id)+(thumb?'.thumb':''),range?{range:req.headers}:undefined);
  if(!obj)return fail('文件暂时无法读取',404);
  const h=new Headers({'Content-Type':thumb?'image/webp':row.mime,'Cache-Control':'private, max-age=900','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Content-Security-Policy':"default-src 'none'; media-src 'self'; img-src 'self'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'});
  if(range&&obj.range){
   const part=obj.range;
   const first='suffix' in part?Math.max(0,obj.size-part.suffix):part.offset??0;
   const last='length' in part&&part.length?Math.min(obj.size-1,first+part.length-1):obj.size-1;
   h.set('Content-Range','bytes '+first+'-'+last+'/'+obj.size);h.set('Content-Length',String(last-first+1));
   return new Response(obj.body,{status:206,headers:h});
  }
  h.set('Content-Length',String(obj.size));
  return new Response(obj.body,{headers:h});
 }catch(e){console.error(e);return fail('连接暂时中断，请稍后重试',503)}
}
// Keep binary uploads on a route handler, separate from progressive form POST handling.
export async function PUT(req:Request){
 if(!guard(req))return fail('请从地图内提交',403);
 const owner=await identity(req);
 if(!owner)return fail('请先登录再上传',401);
 if(Number(req.headers.get('content-length')||0)>MAX+800000)return fail('请上传不超过 16 MB 的文件',413);
 const db=env.DB!,bucket=env.BUCKET!;
 const uid=crypto.randomUUID();
 try{
  const data=await req.formData();
  const txt=(key:string,len:number)=>String(data.get(key)??'').trim().slice(0,len);
  const land=txt('land',60),old=txt('replace',50);
  if(!ids.has(land))return fail('请选择可上传的陆地街区');
  const media=data.get('media'),thumb=data.get('thumb');
  if(!(media instanceof File)||!media.size||media.size>MAX)return fail('请选择 16 MB 以内的图片、短视频或音频');
  const mime=await typeOf(media);
  if(!mime)return fail('请换用 JPG、PNG、GIF、WebP、MP4 或 MP3 等常用格式');
  if(old&&(!valid(old)||!await db.prepare('SELECT id FROM works WHERE id=? AND creator=? AND land=?').bind(old,owner,land).first()))return fail('只能替换自己在本街区的作品',403);
  const preview=Number(thumb instanceof File && thumb.size>0&&thumb.size<650000&&await typeOf(thumb)==='image/webp');
  const rec:Stored={id:uid,land,creator:owner,nickname:txt('nickname',16)||'徐州街坊',title:txt('title',32)||'街角一刻',story:txt('story',200),media:mime.split('/')[0],mime,size:media.size,preview,created:Date.now()};
  await bucket.put(key(uid),await media.arrayBuffer(),{httpMetadata:{contentType:mime}});
  if(preview)await bucket.put(key(uid)+'.thumb',await (thumb as File).arrayBuffer(),{httpMetadata:{contentType:'image/webp'}});
  const add=db.prepare('INSERT INTO works(id,land,creator,nickname,title,story,media,mime,size,preview,created) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(uid,land,owner,rec.nickname,rec.title,rec.story,rec.media,mime,media.size,preview,rec.created);
  if(old){
   await db.batch([add,db.prepare('DELETE FROM works WHERE id=? AND creator=? AND land=?').bind(old,owner,land)]);
   await bucket.delete([key(old),key(old)+'.thumb']).catch(console.warn);
  }else await add.run();
  return json(expose(rec,owner),201);
 }catch(e){
  console.error(e);
  try{if(!await db.prepare('SELECT id FROM works WHERE id=?').bind(uid).first())await bucket.delete([key(uid),key(uid)+'.thumb']);}catch{}
  return fail('上传未完成，请检查文件并重试',503)
 }
}
export async function DELETE(req:Request){
 if(!guard(req))return fail('请从地图内操作',403);
 const owner=await identity(req),id=new URL(req.url).searchParams.get('id')||'';
 if(!owner||!valid(id))return fail('请先登录',401);
 try{
  const r=await env.DB!.prepare('DELETE FROM works WHERE id=? AND creator=?').bind(id,owner).run();
  if(!r.meta.changes)return fail('你只能移除自己发布的作品',403);
  await env.BUCKET!.delete([key(id),key(id)+'.thumb']);
  return json({ok:true})
 }catch{return fail('移除失败，请刷新后重试',503)}
}
