'use client'
import React,{useState,useEffect,useRef,useMemo} from 'react'
import {City,Geo,Lot,Work,workURL,no,areaName,fit,XY} from './city'
import {Plus,Minus,Maximize,MapPin,BookImage,Search,X,LocateFixed,ChevronRight,ImagePlus,FolderOpen,Music2,FileVideo,Trash2,RefreshCw,HelpCircle,ArrowLeft,Layers,Expand,Hand,MapPinned,CloudUpload} from 'lucide-react'
const asImage=(f:File)=>f.type.startsWith('image/')||/\.(jpe?g|gif|png|avif|webp)$/i.test(f.name)
const asAudio=(f:File)=>f.type.startsWith('audio/')||/\.(mp3|m4a|ogg|wav)$/i.test(f.name)
const accept='image/jpeg,image/png,image/gif,image/webp,image/avif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm,.m4a'
const bytes=16*1024*1024
function Preview({src,type,small=false}:{src:string;type:string;small?:boolean}){
 const [clip,setClip]=useState(''),[bad,setBad]=useState(false)
 const remote=!small&&type!=='image'&&src.startsWith('/api/')
 useEffect(()=>{
  setBad(false);setClip('')
  if(!remote)return
  // Only the currently opened recording is fetched. A local object URL supports seeking.
  let uri=''
  const abort=new AbortController()
  fetch(src,{signal:abort.signal}).then(async r=>{
   if(!r.ok)throw new Error('file')
   const body=await r.blob()
   if(abort.signal.aborted)return
   uri=URL.createObjectURL(body);setClip(uri)
  }).catch(()=>{if(!abort.signal.aborted)setBad(true)})
  return ()=>{abort.abort();if(uri)URL.revokeObjectURL(uri)}
 },[src,remote])
 if(bad)return <p role="alert">文件暂时无法播放，请检查网络或文件格式。</p>
 if(type==='image')return <img className="media" src={src} alt="街区作品" />
 if(small)return type==='video'?<FileVideo/>:<Music2/>
 if(remote&&!clip)return <p role="status">正在载入作品…</p>
 if(type==='video')return <video className="media" src={remote?clip:src} controls playsInline preload="metadata" onError={()=>setBad(true)}/>
 return <div className="tape"><Music2 size={53}/><audio controls src={remote?clip:src} preload="metadata" onError={()=>setBad(true)}/></div>
}
async function previewBlob(file:File,url:string):Promise<Blob|null>{
 if(asAudio(file))return null
 const img=asImage(file)?new Image():document.createElement('video')
 const isV=img instanceof HTMLVideoElement
 if(isV){img.muted=true;img.playsInline=true;img.preload='auto'}
 try{
  await new Promise((res,rej)=>{
    const timer=setTimeout(()=>rej(new Error('timeout')),4800)
    img.addEventListener(isV?'loadeddata':'load',()=>{clearTimeout(timer);res(true)},{once:true})
    img.addEventListener('error',()=>{clearTimeout(timer);rej(new Error('file'))},{once:true})
    img.src=url
  })
  const c=document.createElement('canvas'),w=isV?img.videoWidth:img.naturalWidth,h=isV?img.videoHeight:img.naturalHeight
  const s=Math.min(1,850/Math.max(w,h))
  c.width=Math.round(w*s);c.height=Math.round(h*s);c.getContext('2d')?.drawImage(img,0,0,c.width,c.height)
  return await new Promise<Blob|null>(r=>c.toBlob(b=>r(b?.type==='image/webp'?b:null),'image/webp',.84))
 }catch{return null}
}
type Mode='browse'|'search'|'help'|'works'|'upload'|'lot'|'view'
const near=(p:Lot,g:Geo)=>g.streets[p.s].a+' · '+g.streets[p.s].n+' · '+no(p)+'号'
function Logo(){return <svg className="logo" viewBox="0 0 50 46" shapeRendering="crispEdges" aria-hidden="true">
 <path fill="#fff3ac" d="M2 20h45v18H3z"/><path fill="#324438" d="M1 20h6v-4h7v-3h22v3h7v4h6v14h-6v3h-6v3h-6v3H19v-3h-6v-3H7v-3H1z"/>
 <path fill="#c88547" d="M4 24h42v8h-6v3h-6v3h-6v3h-6v-3h-6v-3h-6v-3H4z"/><path fill="#fac56a" d="M4 23h21v17h-3v-3h-6v-3h-6v-3H4z"/>
 <path fill="#83bc58" d="M4 21h6v-3h6v-3h18v3h6v3h6v4h-6v3h-6v3h-6v3h-6v-3h-6v-3h-6v-3H4z"/>
 <path fill="#d9ec7d" d="M5 22h10v3h7v3h5v4h-5v-3h-6v-3h-6v-2H5z"/><path fill="#2c3737" d="M19 0h12v3h4v4h3v12h-4v5h-4v4h-3v3h-4v-3h-3v-4h-4v-5h-4V7h3V3h4z"/>
 <path fill="#f96135" d="M20 3h10v3h3v3h2v8h-4v5h-3v3h-2v2h-2v-2h-2v-3h-3v-5h-4V9h2V6h3z"/>
 <path fill="#ffad48" d="M20 4h9v2h-8v2h-3v6h-2V9h2V6h2z"/><path fill="#fff6d8" d="M22 8h6v2h2v5h-2v2h-6v-2h-2v-5h2z"/>
 </svg>}
export default function Page(){
 const cvs=useRef<HTMLCanvasElement>(null),map=useRef<City|null>(null),dialog=useRef<HTMLDivElement>(null),tip=useRef<HTMLDivElement>(null),fileInput=useRef<HTMLInputElement>(null),searchInput=useRef<HTMLInputElement>(null)
 const [geo,G]=useState<Geo>(),[status,setStatus]=useState(''),[zoom,Z]=useState(100),[mode,M]=useState<Mode>('browse'),[pick,Pick]=useState(false),[seen,Seen]=useState(false)
 const [works,W]=useState<Work[]>([]),[signed,Signed]=useState(false),[err,Err]=useState(''),[sel,S]=useState<Lot>(),[active,A]=useState<Work>(),[own,Own]=useState(false),[query,Q]=useState(''),[focusName,F]=useState('')
 const [file,FileSet]=useState<File>(),[url,URLSet]=useState(''),[title,T]=useState(''),[by,By]=useState(''),[story,B]=useState(''),[editing,Edit]=useState(''),[saving,Save]=useState(false),[ask,Ask]=useState(false),[drop,Drop]=useState(false),[toast,Toast]=useState(''),[full,Full]=useState(false)
 const [loadError,LoadError]=useState(false),[simple,Simple]=useState(false)
 const counter=useRef(0),held=useRef(new Map<number,XY>()),gesture=useRef({x:0,y:0,moved:false}),nudge=useRef(0)
 const notice=(s:string)=>{Toast(s);clearTimeout(nudge.current);nudge.current=window.setTimeout(()=>Toast(''),2800)}
 async function sync(){ Signed(false); W([]); setStatus(''); return;
  const token=++counter.current
  try{
   const r=await fetch('/api/works',{cache:'no-store'});if(!r.ok)throw new Error()
   const data=await r.json() as {works:Work[];signed:boolean}
   if(token!==counter.current)return
   W(data.works);Signed(data.signed);setStatus('')
  }catch{if(token===counter.current)setStatus('暂未连接到共创作品库')}
 }
 useEffect(()=>{
  let killed=false
  fetch('./public/map/xuzhou.json').then(r=>r.json() as Promise<Geo>).then((data:Geo)=>{
    if(killed||!cvs.current)return;const city=new City(cvs.current,data,Z);map.current=city;G(data)
  }).catch(()=>LoadError(true))
  try{By(localStorage.getItem('xz-by')||'')}catch{}
  sync()
  const onfocus=()=>{if(!document.hidden)sync()}
  const timer=window.setInterval(onfocus,18000)
  document.addEventListener('visibilitychange',onfocus)
  const canvas=cvs.current!;
  const wheeling=(e:WheelEvent)=>{e.preventDefault();if(!map.current)return;hideTip();Seen(true);map.current.zoom(Math.exp(-fit(e.deltaY*(e.deltaMode?16:1)*.00165,-.6,.6)),e.clientX,e.clientY)}
  canvas.addEventListener('wheel',wheeling,{passive:false})
  return ()=>{killed=true;map.current?.dispose();clearInterval(timer);document.removeEventListener('visibilitychange',onfocus);canvas.removeEventListener('wheel',wheeling)}
 },[])
 useEffect(()=>{map.current?.setWorks(works)},[geo,works])
 const bare=simple||pick||!!sel
 useEffect(()=>{const c=map.current;if(c){c.bare=bare;c.invalidate()}},[geo,bare])
 useEffect(()=>{if(!file){URLSet('');return}const uri=URL.createObjectURL(file);URLSet(uri);return()=>URL.revokeObjectURL(uri)},[file])
 const pop=mode!=='browse'
 useEffect(()=>{
  if(map.current){map.current.picked=sel||null;map.current.hover=null}
  hideTip();Ask(false);Err('');Full(false);if(dialog.current)dialog.current.scrollTop=0
  if(mode==='search')searchInput.current?.focus()
  else if(pop)dialog.current?.focus({preventScroll:true})
 },[mode,sel])
 function close(){
  if(saving)return
  Toast('');M('browse');Pick(false);A(undefined);S(undefined);FileSet(undefined);Edit('');T('');B('');Err('');Ask(false);Drop(false)
 }
 function startPick(){Toast('');close();Pick(true);Seen(true)}
 function hideTip(){if(tip.current)tip.current.style.display='none'}
 function landOf(id:string){return geo?.lots.find(p=>p.id===id)}
 function openUpload(l:Lot,w?:Work,selectedFile?:File){
  Toast('');S(l);Edit(w?.id||'');if(w)By(w.nickname);T(w?.title||'');B(w?.story||'');FileSet(undefined);A(w);M('upload');Pick(false);Seen(true)
  if(selectedFile)choose(selectedFile)
 }
 function openLand(l:Lot,direct=false){
  Toast('');Seen(true);Pick(false);S(l);map.current?.focus(l)
  if(direct||!works.some(w=>w.land===l.id)){openUpload(l);return} M('lot')
 }
 function choose(f?:File){
  if(!f)return
  if(f.size>bytes||f.size===0){Err('请选择 16 MB 以内的非空文件');return}
  if(!/^(image|video|audio)\//.test(f.type)&&!/(mp4|m4a|webm|mp3|jpg|jpeg|gif|png|webp|wav|mov|avif|ogg)$/i.test(f.name)){Err('请选择图片、音频或视频文件');return}
  FileSet(f);Err('')
  if(!title.trim()&&!editing)T(f.name.replace(/\.[^.]*$/,'').slice(0,32))
 }
 const dist=(pts:XY[])=>Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])
 function down(e:React.PointerEvent<HTMLCanvasElement>){
  if(e.button!==0||!map.current||saving)return
  if(pop){if(mode==='upload'&&file)return;close()}
  hideTip();map.current.interrupt();e.currentTarget.setPointerCapture(e.pointerId)
  held.current.set(e.pointerId,[e.clientX,e.clientY]);gesture.current={x:e.clientX,y:e.clientY,moved:held.current.size>1}
  e.currentTarget.style.cursor='grabbing'
 }
 function move(e:React.PointerEvent<HTMLCanvasElement>){
  const city=map.current;if(!city)return
  let x=e.clientX,y=e.clientY;const ptrs=held.current,gestureState=gesture.current
  if(ptrs.has(e.pointerId)){
   const prev=ptrs.get(e.pointerId)!,before=Array.from(ptrs.values())
   ptrs.set(e.pointerId,[x,y])
   if(Math.hypot(x-gestureState.x,y-gestureState.y)>5||ptrs.size>1)gestureState.moved=true
   if(!gestureState.moved)return
   Seen(true)
   if(ptrs.size===1)city.moveTo(city.cam.x-(x-prev[0])/city.cam.k,city.cam.y-(y-prev[1])/city.cam.k)
   if(ptrs.size===2){
    const after=Array.from(ptrs.values());const u=(before[0][0]+before[1][0])/2,v=(before[0][1]+before[1][1])/2
    city.zoom(dist(after)/(dist(before)||1),u,v);city.moveTo(city.cam.x-(x-prev[0])*.5/city.cam.k,city.cam.y-(y-prev[1])*.5/city.cam.k)
   }
   return
  }
  if(e.pointerType==='touch'||pop)return
  const l=city.target(x,y);city.hover=l
  e.currentTarget.style.cursor=l?'pointer':'grab'
  if(l&&tip.current&&geo){
   const el=tip.current;el.textContent=geo.streets[l.s].n+' · '+no(l)+'号'+(city.works.has(l.id)?'  · '+city.works.get(l.id)!.length+' 份作品':'  ＋')
   el.style.display='block';el.style.left=fit(x+14,6,city.w-el.offsetWidth-8)+'px';el.style.top=(y>city.h-70?y-49:y+20)+'px'
  }else hideTip()
 }
 function up(e:React.PointerEvent<HTMLCanvasElement>){
  if(!held.current.delete(e.pointerId))return;e.currentTarget.style.cursor='grab'
  const city=map.current
  if(gesture.current.moved||!city)return
  const l=city.target(e.clientX,e.clientY)
  if(l)openLand(l,pick)
  else notice('请选择陆地街区，避开道路和水面')
 }
 function onKey(e:React.KeyboardEvent<HTMLCanvasElement>){
  const c=map.current;if(!c)return
  const d=100/c.cam.k
  if(['-','=','+','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','Enter'].includes(e.key))e.preventDefault()
  if(['-','=','+'].includes(e.key))c.zoom(e.key==='-'?.74:1.35,undefined,undefined,true)
  if(e.key==='Home')c.home()
  if(e.key==='Enter'){const l=c.target(c.w/2,c.h/2);if(l)openLand(l,pick);else openSearch()}
  if(e.key.startsWith('Arrow'))c.moveTo(c.cam.x+(e.key==='ArrowLeft'?-d:e.key==='ArrowRight'?d:0),c.cam.y+(e.key==='ArrowUp'?-d:e.key==='ArrowDown'?d:0))
 }
 async function upload(e:React.FormEvent){
  e.preventDefault();if(!signed){Err('GitHub 公开演示版本仅供浏览，请进入原版网站上传。');return}if(saving||!file||!sel)return
  Save(true);Err('')
  try{
   const form=new FormData();form.set('media',file);form.set('land',sel.id);form.set('title',title||geo!.streets[sel.s].n+'的日常');form.set('story',story);form.set('nickname',by);form.set('replace',editing)
   const b=await previewBlob(file,url);if(b)form.set('thumb',b,'thumb.webp')
   const r=await fetch('/api/works',{method:'PUT',headers:{'x-xz-map':'1'},body:form})
   if(!r.ok){
    const info=await r.json().catch(()=>null) as {message?:string}|null
    Err(info?.message||(r.status===413?'文件超出接收大小，请压缩后重试。':'上传失败（'+r.status+'），请重试。'));return
   }
   const data=await r.json() as Work
   if(!data?.id)throw new Error('no work')
   try{localStorage.setItem('xz-by',by)}catch{}
   counter.current++;W(ws=>[data,...ws.filter(v=>v.id!==editing&&v.id!==data.id)]);FileSet(undefined);A(data);M('view');notice(editing?'作品已替换':'作品已放上地图');sync()
  }catch{Err('提交状态未确认，请刷新作品集后核对。')}finally{Save(false)}
 }
 async function remove(){
  if(!active||saving)return
  Save(true)
  try{const r=await fetch(workURL(active.id),{method:'DELETE',headers:{'x-xz-map':'1'}})
   if(!r.ok){Err((await r.json() as {message:string}).message);return}
   counter.current++;W(ws=>ws.filter(w=>w.id!==active.id));A(undefined);M('lot');notice('已移除作品');sync()
  }catch{Err('移除失败，请重试')}finally{Save(false)}
 }
 function openSearch(){Q('');M('search')}
 function jumpStreet(i:number){
  if(!geo||!map.current)return
  const st=geo.streets[i]
  F(st.n);map.current.activeStreet=i;map.current.frameBox(st.b);M('browse');S(undefined);Seen(true)
 }
 function goHome(){F('');close();map.current?.home()}
 function openView(v:Work){
  const p=landOf(v.land);if(!p)return
  map.current?.focus(p);S(p);A(v);M('view')
 }
 useEffect(()=>{
  const fn=(e:KeyboardEvent)=>{if(e.key==='Escape'){if(full)Full(false);else if(ask)Ask(false);else close()}}
  window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)
 })
 const matches=useMemo(()=>{
  if(!geo)return []
  const word=query.trim().replace(/\s/g,'')
  return geo.streets.map((s,i)=>({...s,i})).filter(s=>(s.a+s.n).includes(word))
 },[query,geo])
 let results=works.filter(v=>mode==='lot'?v.land===sel?.id:!own||v.mine)
 const searchExtra=geo&&query.trim()?geo.lots.filter(p=>p.n.includes(query.trim())).slice(0,60):[]
 const names=geo&&query.trim()?geo.captions.filter(n=>n[0].includes(query.trim())):[]
 const name=mode==='works'?'共创作品':mode==='view'?'街区作品':mode==='search'?'找街区':mode==='help'?'地图说明':mode==='upload'?(editing?'替换作品':'上传作品'):'街区作品'
 return <main className={pop?'opened':''}>
 <canvas ref={cvs} className="map" tabIndex={0} aria-label="徐州主城区共创地图，拖动浏览，滚轮或双指缩放，点击陆地街区上传作品" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={e=>{held.current.delete(e.pointerId);gesture.current.moved=true}} onPointerLeave={()=>{hideTip();if(map.current)map.current.hover=null}} onKeyDown={onKey} onDragOver={e=>{e.preventDefault();if(map.current&&!pop)map.current.hover=map.current.target(e.clientX,e.clientY)}} onDrop={e=>{e.preventDefault();if(pop)return;const l=map.current?.target(e.clientX,e.clientY);if(l){map.current?.focus(l);openUpload(l,undefined,e.dataTransfer.files[0])}else notice('请把文件放在陆地街区上')}}/>
 <div className="tooltip" ref={tip}/><div className="static-demo-badge">GitHub 浏览版 · <a href="https://xuzhou-life.botanicalpecan2.chatgpt.site" target="_blank" rel="noopener noreferrer">完整共创地图</a></div>
 {!geo&&<div className="splash"><Logo/>{loadError?<button onClick={()=>location.reload()}>重新加载地图</button>:'正在铺开徐州街巷…'}</div>}
 <header>
 <div className="brandBox"><button className="brand panel" onClick={goHome} aria-label="徐州生活，回到初始位置"><Logo/><div><h1>徐州生活</h1><span>共 创 地 图</span></div></button>
 <div className="modeTools"><button className="search panel" onClick={openSearch} aria-label="搜索街道、地标或道路"><Search size={19} strokeWidth={2.6}/>{focusName||'搜索街区'}</button>
 <button className={'panel layer'+(bare?' on':'')} title={bare?'显示街景':'隐藏街景，查看地块'} aria-label={bare?'显示街景':'只看街区轮廓'} aria-pressed={bare} onClick={()=>{Simple(!bare);if(pick)Pick(false);hideTip();notice(bare?'已显示街景':'已隐藏街景，点陆地可上传')}}><Layers size={19}/></button></div></div>
 <nav>
 <button className="panel ico" title="地图说明" aria-label="地图说明" onClick={()=>M('help')}><HelpCircle/></button>
 <button className="panel library" onClick={()=>{Own(false);M('works');sync()}} aria-label="查看共创作品"><BookImage/><span>作品集</span>{works.length>0&&<b>{works.length}</b>}</button>
 <button className="panel primary" onClick={startPick}><Plus strokeWidth={3}/><span>上传作品</span></button>
 </nav></header>
 {focusName&&!pop&&<button className="pickedArea panel" onClick={()=>{F('');if(map.current){map.current.activeStreet=-1;map.current.invalidate()}}}>{focusName}<X size={15}/></button>}
 {!pop&&<div className="corner">
 <button aria-label="查看全部主城区" className="compass" title="查看全域" onClick={()=>{F('');if(map.current){map.current.activeStreet=-1;map.current.frameBox(map.current.g.bounds)}}}><span>北</span><svg width="39" height="40" viewBox="0 0 40 40"><path d="M20 2 33 35 20 29 7 35Z" stroke="#303c36" strokeWidth="2.5" fill="#fd6034"/><path d="M20 6v21L10 32Z" fill="#fff5ca"/></svg></button>
 <a href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">© OpenStreetMap 贡献者</a>
 </div>}
 {!pop&&<div className="zoom">
 <button className="panel ico" title="回到中心" aria-label="回到中心" onClick={goHome}><LocateFixed/></button>
 <div className="panel bar">
 <button className="ico" title="缩小" aria-label="缩小" onClick={()=>map.current?.zoom(.75,undefined,undefined,true)}><Minus/></button>
 <button title="查看全部主城区" className="pct" onClick={()=>{if(map.current)map.current.frameBox(map.current.g.bounds)}}>{zoom}%</button>
 <button className="ico" title="放大" aria-label="放大" onClick={()=>map.current?.zoom(1.35,undefined,undefined,true)}><Plus/></button>
 </div></div>}
 {!pop&&geo&&(!seen||pick)&&!toast&&<div className={'hint '+(pick?'choosing':'')}>{pick?<MapPinned size={21}/>:<Hand size={19}/>}<span>{pick?'选一块陆地街区上传作品':'拖动地图，点街区上传作品'}</span><button aria-label="关闭提示" onClick={()=>{Pick(false);Seen(true)}}><X size={17}/></button></div>}
 {toast&&<div className="toast" role="status">{toast}</div>}
 {status&&!pop&&<button className="connection" onClick={sync}>{status}，点此重试</button>}
 {pop&&geo&&<div className="backdrop" onClick={()=>{if(mode!=='upload'||!file)close()}}>
 <section role="dialog" aria-label={name} ref={dialog} tabIndex={-1} className={'sheet panel '+mode} onClick={e=>e.stopPropagation()}>
 <div className="sheetTop">{mode==='view'&&<button aria-label="返回街区" onClick={()=>{M('lot');A(undefined)}}><ArrowLeft size={21}/></button>}<h2>{name}</h2><button className="compact" aria-label="关闭" onClick={close} disabled={saving}><X/></button></div>
 {sel&&<div className="location"><MapPin size={17}/> {near(sel,geo)}</div>}
 {mode==='search'&&<><div className="find"><Search size={20}/><input ref={searchInput} value={query} placeholder="搜索街道、地标或道路" onChange={e=>Q(e.target.value)}/></div>
  <button className="all" onClick={()=>{if(map.current){map.current.activeStreet=-1;map.current.frameBox(geo.bounds);M('browse');F('')}}}><Maximize size={17}/>查看主城区全图</button>
  {names.map(([n,x,y])=><button className="row" key={n} onClick={()=>{map.current?.go({x,y,k:.44});M('browse');F('');if(map.current)map.current.activeStreet=-1}}><MapPin size={18}/>{n}<ChevronRight/></button>)}
  {matches.length>0&&<h3>街道</h3>}
  {matches.map(s=><button key={s.n} className="row" onClick={()=>jumpStreet(s.i)}><b>{s.n}</b><small>{s.a}</small><span className="right">{s.c} 块</span><ChevronRight size={17}/></button>)}
  {!!searchExtra.length&&<h3>道路附近的街区</h3>}
  {searchExtra.map(p=><button className="row" key={p.id} onClick={()=>openLand(p,pick)}><div className="text"><b>{areaName(geo,p)}</b><small>{p.n}</small></div><ChevronRight size={18}/></button>)}
  {!matches.length&&!searchExtra.length&&!names.length&&<p>没有匹配的街区，试试“彭城”或“淮海东路”。</p>}
 </>}
 {mode==='upload'&&sel&&<form onSubmit={upload}>
  {sel.n&&<p className="near">附近道路　{sel.n}</p>}
  <input hidden type="file" accept={accept} ref={fileInput} onChange={e=>{choose(e.target.files?.[0]);e.target.value=''}}/>
  <div className={'dropzone '+(drop?'over':'')} onDragOver={e=>{e.preventDefault();Drop(true)}} onDragLeave={()=>Drop(false)} onDrop={e=>{e.preventDefault();Drop(false);choose(e.dataTransfer.files[0])}}>
   {file&&url?<Preview type={asImage(file)?'image':asAudio(file)?'audio':'video'} src={url}/>:<button type="button" disabled={saving} onClick={()=>fileInput.current?.click()}><ImagePlus size={39} strokeWidth={1.8}/><strong>选取文件或拖到这里</strong><span>图片、GIF、视频或音频 · 最大 16 MB</span></button>}
  </div>
  {file&&<div className="fileLine"><span>{file.name}</span><button type="button" disabled={saving} onClick={()=>fileInput.current?.click()}>重新选择</button></div>}
  <label>作品名<input value={title} maxLength={32} onChange={e=>T(e.target.value)} placeholder={geo.streets[sel.s].n+'的日常'}/></label>
  <label>署名<input maxLength={16} value={by} onChange={e=>By(e.target.value)} placeholder="徐州街坊（选填）"/></label>
  <label>街区故事<textarea value={story} onChange={e=>B(e.target.value)} maxLength={200} placeholder="这里发生过什么？（选填）" rows={2}/></label>
  {err&&<p role="alert" className="error">{err}</p>}
  <small>本页为公开地图演示，作品上传请前往原站。</small>
  {signed?<button disabled={!file||saving} type="submit" className="primary panel wide"><CloudUpload size={20}/>{saving?'正在上传…':editing?'确认替换':'放上地图'}</button>:<a className="panel primary wide" href="https://xuzhou-life.botanicalpecan2.chatgpt.site" target="_blank" rel="noopener noreferrer">前往原站上传</a>}
  {works.some(w=>w.land===sel.id)&&<button type="button" className="textbutton" disabled={saving} onClick={()=>{M('lot');FileSet(undefined);Edit('')}}>查看本街区其他作品</button>}
 </form>}
 {mode==='works'&&<div className="tabs"><button className={!own?'here':''} onClick={()=>Own(false)}>全部作品</button><button className={own?'here':''} onClick={()=>Own(true)}>我上传的</button></div>}
 {(mode==='works'||mode==='lot')&&<>
  {status&&<button className="row" onClick={sync}><RefreshCw/>{status}，重试</button>}
  {!results.length&&!status&&<div className="empty"><FolderOpen size={53} strokeWidth={1.4}/><h3>{own?'你还没有上传作品':'这里还没有作品'}</h3><p>挑一个熟悉的街角，放上第一份作品。</p></div>}
  {results.map(w=><button className="workRow" key={w.id} onClick={()=>openView(w)}><div className="mini">{w.preview||w.media==='image'?<img src={workURL(w.id,true)} alt=""/>:<Preview src="" type={w.media} small/>}</div><div className="text"><b>{w.title}</b><small>{landOf(w.land)?areaName(geo,landOf(w.land)!):''} · {w.nickname}</small></div><ChevronRight size={18}/></button>)}
  <button className="primary panel wide" onClick={()=>sel?openUpload(sel):startPick()}><Plus size={20}/>{sel?'在这里上传':'选择街区上传'}</button>
 </>}
 {mode==='view'&&active&&sel&&<>
  <div className="display"><Preview src={workURL(active.id)} type={active.media}/>{active.media==='image'&&<button aria-label="放大作品" onClick={()=>Full(true)}><Expand size={19}/></button>}</div>
  <h3 className="postTitle">{active.title}</h3>
  <small>{active.nickname}　·　{new Date(active.created).toLocaleDateString('zh-CN')}</small>
  {active.story&&<p className="story">{active.story}</p>}
  {active.mine&&!ask&&<div className="edits"><button onClick={()=>openUpload(sel,active)}><RefreshCw size={16}/>替换</button><button onClick={()=>Ask(true)}><Trash2 size={16}/>移除</button></div>}
  {ask&&<div className="warn">从地图中移除这份作品？<div className="edits"><button onClick={()=>Ask(false)}>取消</button><button disabled={saving} onClick={remove}>确认移除</button></div></div>}
  {err&&<p className="error">{err}</p>}
  <button onClick={()=>openUpload(sel)} className="panel primary wide"><Plus size={19}/>在这里上传</button>
 </>}
 {mode==='help'&&<div className="helpbody">
   <h3>一人一景，拼出徐州生活</h3><p>拖动地图探索徐州，滚轮或双指缩放。点搜索旁的图层按钮可以隐藏街景。点陆地街区上传，也可以把文件直接拖到地块上。</p>
   <div className="legend"><i/>可上传街区<i/>水面<i/>道路</div>
   <h3>同一个街区可以有多份作品</h3><p>街区会铺上最近一份照片、动图或短视频的预览图。有声音的街区会标上音符。点击街区可浏览全部作品。你可以替换或移除自己上传的内容。</p>
   <h3>地图范围</h3><p>鼓楼区、云龙区和泉山区，按街道、路网、铁路及水域分出 {geo.lots.length} 个共创地块。道路和水面不能上传。街区编号仅用于定位，沿街建筑是生活场景示意。此图采用斜视投影，路宽做了视觉调整。</p>
   <p className="fine">地理数据 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap 贡献者</a>，来自 <a href="https://download.geofabrik.de/asia/china/jiangsu/" target="_blank" rel="noreferrer">Geofabrik</a>。<a href="./public/map/xuzhou.json" download>下载衍生地图数据</a>（ODbL 1.0）</p>
 </div>}
 </section></div>}
 {full&&active&&<button className="full" onClick={()=>Full(false)} aria-label="关闭大图"><img src={workURL(active.id)} alt={active.title}/><X/></button>}
 </main>
}
