export type Work={id:string;land:string;mine:boolean;nickname:string;title:string;story:string;media:string;preview:boolean;created:number}
export type XY=[number,number]
type R=[number,number,number,number]
export type Lot={id:string;s:number;num:number;x:number;y:number;r:number;b:R;p:string;m:string;n:string;z:number;t?:[number,number,number][];shape:Path2D;mask:Path2D}
type Region={a:string;n:string;b:R;c:number;x:number;y:number;d:string}
type Cap=[string,number,number]
type Chunk=[number,number,number,number,string]
export type Geo={bounds:R;outline:string;lots:Lot[];streets:Region[];routes:[string,XY[]][];water:Chunk[];parks:Chunk[];side:string;bridges:string;rail:string[];roads:string[][];captions:Cap[];icons:[number,number,number,number,string][];river:XY[]}
export const workURL=(id:string,thumb=false)=>'/api/works?id='+id+(thumb?'&thumb=1':'');
export const no=(p:Lot)=>String(p.num).padStart(2,'0');
export const areaName=(g:Geo,p:Lot)=>g.streets[p.s].n+' '+no(p)+' 号街区';
export const fit=(x:number,l:number,h:number)=>Math.max(l,Math.min(x,h))
type C=CanvasRenderingContext2D
type Point={x:number;y:number}
type Camera=Point & {k:number}
const palette=['#f4d58b','#fbe2a3','#f9dda0','#f4cb85','#f5d99b','#ffe5af','#f9d396','#fbe3a4']
const lawns=['#a9d772','#aade84','#b8e088','#a7d47b','#bdda78','#bfdf83']
function poly(c:C,coords:number[],fill:string,stroke?:string){
 c.beginPath();c.moveTo(coords[0],coords[1]); for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);c.closePath();c.fillStyle=fill;c.fill()
 if(stroke){c.strokeStyle=stroke;c.lineWidth=.8;c.stroke()}
}
function createDecor(k:number){
 const el=document.createElement('canvas');el.width=52;el.height=50
 const g=el.getContext('2d')!;g.translate(26,44);g.scale(1.5,1.5)
 const rect=(x:number,y:number,w:number,h:number,col:string)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
 poly(g,[-8,0,1,-5,13,-1,4,4],'rgba(54,76,49,.23)')
 if(k<4){
   let outline=['#3d6741','#436338','#26614f','#36674b'][k]
   rect(-1,-8,3,9,'#654c39');rect(-1,-7,1,7,'#bb8348')
   for(let [x,y,r] of (k===2?[[0,-11,6],[0,-16,5],[0,-20,3]]:k===3?[[-3,-9,5],[3,-9,5],[0,-14,6]]:[[0,-10,7],[0,-14,6]])){
    rect(x-r,y-r+3,2*r,2*r-5,outline);rect(x-r+2,y-r+1,2*r-4,2*r-1,outline)
    rect(x-r+1,y-r+3,2*r-3,2*r-6,['#69aa46','#92bb3e','#3fa06a','#5daa51'][k])
    rect(x-r+2,y-r+1,2*r-5,2*r-6,['#9bcf39','#d3d739','#65bf52','#80c846'][k])
    rect(x-r+3,y-r+1,3,2,'#d8e954');rect(x-r+1,y-r+4,3,2,'#bbdb47')
   }
 }else{
  let h=[7,9,12,6,15][k-4],ink='#73553c'
  poly(g,[-11,-5,0,0,11,-5,11,-h-5,-11,-h-5],'#fff0ce',ink)
  poly(g,[0,0,11,-5,11,-h-5,0,-h],'#cca777',ink)
  for(let j=3;j<h;j+=4){for(let i=0;i<3;i++){rect(-9+i*3,-j-4+i,2,2,'#48717a');rect(2+i*3,-j-1-i,2,2,'#3f596a')}}
  g.translate(0,-h)
  if(k===6||k===8){
   poly(g,[-12,-5,0,-11,12,-5,0,1],'#f3f2db',ink);poly(g,[-6,-6,-1,-8,4,-6,0,-4],'#93aca8')
  }else{
   const colors=['#ff8956','#6591a5','#f29b5a','#e77549','#f4d389']
   poly(g,[-12,-5,-7,-12,5,-6,0,1],colors[k-4],ink)
   poly(g,[0,1,5,-6,12,-5],'#fff1c8',ink)
   poly(g,[-7,-12,6,-6,12,-5,0,-11],k===5?'#436277':'#ad4530',ink)
   for(let j=0;j<3;j++)rect(-8+j*3,-10+j*2,2,1,'#ffda94')
  }
 }
 return el
}
function routeAt(pts:XY[],t:number){
 let d=0;const ds=pts.slice(1).map(([x,y],i)=>d+=Math.hypot(x-pts[i][0],y-pts[i][1]));
 let at=t*d,j=ds.findIndex(a=>a>=at);if(j<0)j=ds.length-1
 const [x,y]=pts[j],[a,b]=pts[j+1],u=(at-(ds[j-1]||0))/(ds[j]-(ds[j-1]||0)||1)
 return [x+(a-x)*u,y+(b-y)*u,Math.atan2(b-y,a-x),d];
}
export class City{
 canvas:HTMLCanvasElement; g:Geo; cam:Camera={x:-715,y:0,k:.18};w=1;h=1;px=1;
 c:C; layer=document.createElement('canvas'); atlas=new Image();decors=Array.from({length:9},(_,i)=>createDecor(i));
 main:Path2D;parks:{b:Chunk;p:Path2D}[];water:{b:Chunk;p:Path2D}[];
 ways:Path2D[][];side:Path2D;rail:Path2D[];bridges:Path2D;streetPaths:Path2D[];visible:Lot[]=[];
 thumbs=new Map<string,HTMLImageElement>();works=new Map<string,Work[]>(); hover:Lot|null=null;picked:Lot|null=null;activeStreet=-1;
 frame=0;tick=0;refresh=true;destroyed=false;bare=false;anim=0;size:ResizeObserver;
 noMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
 pins:{x:number;y:number;w:number;h:number;lot:Lot}[]=[];
 updateZoom:(z:number)=>void
 constructor(canvas:HTMLCanvasElement,data:Geo,update:(z:number)=>void){
  this.g=data;this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false})!;this.updateZoom=update;
  this.main=new Path2D(data.outline);
  for(const a of data.lots){a.shape=new Path2D(a.p);a.mask=new Path2D(a.m)}
  const parse=(d:Chunk[])=>d.map(b=>({b,p:new Path2D(b[4])}))
  this.water=parse(data.water);this.parks=parse(data.parks);this.streetPaths=data.streets.map(s=>new Path2D(s.d))
  this.ways=data.roads.map(r=>r.map(t=>new Path2D(t)));this.rail=data.rail.map(r=>new Path2D(r))
  this.side=new Path2D(data.side);this.bridges=new Path2D(data.bridges);
  this.atlas.onload=()=>this.invalidate(); this.atlas.src='./public/art/blocks.png'
  this.resize();this.home(false);this.size=new ResizeObserver(()=>this.resize());this.size.observe(canvas);
  document.fonts.load('18px Fusion').then(()=>this.invalidate()).catch(()=>{})
  this.run(0);
 }
 dispose(){this.destroyed=true;this.size.disconnect();cancelAnimationFrame(this.frame);cancelAnimationFrame(this.anim)}
 resize(){
  const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
  this.px=Math.min(2,window.devicePixelRatio||1);this.w=w;this.h=h;
  this.layer.width=this.canvas.width=Math.round(w*this.px);this.layer.height=this.canvas.height=Math.round(h*this.px);this.invalidate()
 }
 home(animate=true){
  this.activeStreet=-1;this.go({x:this.w<650?-370:-710,y:30,k:this.startZoom},animate)
 }
 get startZoom(){return fit(Math.max(this.w/7650,this.h/6040),.107,.38)}
 get minZoom(){return Math.max(.012,Math.min(this.w/22500,(this.h-80)/25100))}
 invalidate(){this.refresh=true}
 setWorks(wa:Work[]){
  this.works.clear();for(const w of wa){const arr=this.works.get(w.land)||[];arr.push(w);this.works.set(w.land,arr)}
  this.invalidate()
 }
 world(x:number,y:number):XY{return [this.cam.x+(x-this.w/2)/this.cam.k,this.cam.y+(y-this.h/2)/this.cam.k]}
 view(x:number,y:number):XY{return [(x-this.cam.x)*this.cam.k+this.w/2,(y-this.cam.y)*this.cam.k+this.h/2]}
 target(x:number,y:number){
  const [a,b]=this.world(x,y); const ctx=this.c;ctx.setTransform(1,0,0,1,0,0);
  for(const p of this.visible){
   if(a<p.b[0]||b<p.b[1]||a>p.b[2]||b>p.b[3])continue;
   if(ctx.isPointInPath(p.mask,a,b,'evenodd'))return p
  }
  return null
 }
 moveTo(x:number,y:number,z=this.cam.k){
  const b=this.g.bounds;
  this.cam={x:fit(x,b[0],b[2]),y:fit(y,b[1],b[3]),k:fit(z,this.minZoom,1.55)};
  this.updateZoom(Math.round(this.cam.k/this.startZoom*100));this.invalidate()
 }
 interrupt(){cancelAnimationFrame(this.anim);this.hover=null}
 go(dest:Camera,animate=true){
  this.interrupt();
  if(!animate||this.noMotion){this.moveTo(dest.x,dest.y,dest.k);return}
  const from=this.cam,start=performance.now()
  const loop=(t:number)=>{let u=fit((t-start)/360,0,1),r=1-(1-u)**3
   this.moveTo(from.x+(dest.x-from.x)*r,from.y+(dest.y-from.y)*r,from.k+(dest.k-from.k)*r)
   if(u<1)this.anim=requestAnimationFrame(loop)
  };this.anim=requestAnimationFrame(loop)
 }
 zoom(ratio:number,x=this.w/2,y=this.h/2,animate=false){
  const [a,b]=this.world(x,y),k=fit(this.cam.k*ratio,this.minZoom,1.55)
  this.go({x:a-(x-this.w/2)/k,y:b-(y-this.h/2)/k,k},animate)
 }
 frameBox(b:R){
  const k=fit(Math.min((this.w-62)/(b[2]-b[0]),(this.h-195)/(b[3]-b[1])),this.minZoom,1.08)
  this.go({x:(b[0]+b[2])/2,y:(b[1]+b[3])/2-28/k,k})
 }
 focus(l:Lot,shift=true){
  const mobile=shift&&this.w<=740
  const freeW=this.w-(shift&&!mobile?418:0),freeH=this.h*(mobile?.36:1)
  const [x0,y0,x1,y1]=l.b
  const k=fit(Math.min((freeW-42)/(x1-x0),(freeH-42)/(y1-y0)),this.minZoom,1.32)
  this.go({x:(x0+x1)/2+(this.w-freeW)/2/k,y:(y0+y1)/2+(this.h-freeH)/2/k,k})
 }
 build(){
  const c=this.layer.getContext('2d')!,g=this.g,w=this.w,h=this.h,k=this.cam.k,px=this.px
  c.setTransform(px,0,0,px,0,0);c.fillStyle='#c9ebdd';c.fillRect(0,0,w,h)
  const [x0,y0]=this.world(-170,-170),[x1,y1]=this.world(w+170,h+170)
  const seen=(b:number[]|Chunk)=>b[2]>=x0&&b[3]>=y0&&b[0]<=x1&&b[1]<=y1
  const fill=(p:Path2D,col:string)=>{c.fillStyle=col;c.fill(p,'evenodd')}
  const line=(p:Path2D,col:string,l:number)=>{c.strokeStyle=col;c.lineWidth=l;c.stroke(p)}
  const world=()=>c.setTransform(px*k,0,0,px*k,px*(w/2-this.cam.x*k),px*(h/2-this.cam.y*k))
  const screen=()=>c.setTransform(px,0,0,px,0,0)
  c.lineCap='round';c.lineJoin='round'
  c.fillStyle='#b3dbcf'
  for(let i=((w/2-this.cam.x*k)%27);i<w;i+=27)for(let j=(h/2-this.cam.y*k)%24;j<h;j+=24)c.fillRect(i,j,2,2)
  world()
  c.save();c.translate(0,8/k);fill(this.main,'#699d89');line(this.main,'#669887',5/k);c.restore()
  fill(this.main,'#eed3a0');line(this.main,'#fff7da',5/k);
  c.save();c.clip(this.main,'evenodd')
  this.visible=g.lots.filter(l=>seen(l.b))
  for(const l of this.visible){
   const j=parseInt(l.id.slice(-3),16);
   const col=l.z?lawns[j%lawns.length]:palette[j%palette.length];
   fill(l.shape,col);line(l.shape,'#c6a776',Math.min(9,1.7/k));
   c.save();c.clip(l.shape,'evenodd');line(l.shape,'#fff4c5',Math.min(32,5.8/k));c.restore()
  }
  for(const p of this.parks)if(seen(p.b)){fill(p.p,'#a3d776');line(p.p,'#83c166',6)}
  if(k>.067){line(this.side,'#ddbd83',13);line(this.side,'#fff1c1',9)}
  for(const p of this.water)if(seen(p.b)){
   line(p.p,'#f8edbd',29);line(p.p,'#4caaaa',12);fill(p.p,'#60cfdb');
   c.save();c.clip(p.p,'evenodd');line(p.p,'#93e3df',37);line(p.p,'#c4f5df',12)
   const gap=Math.max(90,13/k)
   for(let i=Math.floor(Math.max(y0,p.b[1])/gap);i*gap<Math.min(y1,p.b[3]);i++){
    for(let j=Math.floor(Math.max(x0,p.b[0])/gap/2);j*2*gap<Math.min(x1,p.b[2]);j++){
     const phase=Math.sin(i*57+j*122);let x=(2*j+phase)*gap,y=i*gap+Math.cos(j*98+i*55)*gap*.32;
     c.fillStyle=phase>0?'#9ae8e5':'#50bdce';c.fillRect(x,y,48+phase*28,1.9/k);
     if(phase>.41)c.fillRect(x+56,y-13,19,1.5/k)
    }
   }c.restore()
  }
  fill(this.rail[0],'#b49f90');line(this.rail[1],'#807971',8)
  c.setLineDash([10,18]);line(this.rail[1],'#fff0ce',4);c.setLineDash([])
  for(let j=2;j>=0;j--){const [r]=this.ways[j];line(r,'#c39f76',14);line(r,'#fff2c8',8);fill(r,'#9a9587')}
  for(let j=2;j>=0;j--)fill(this.ways[j][0],j===2?'#bcb5a2':'#858a8d')
  if(k>.052){
   c.setLineDash([21,20]);line(this.ways[0][1],'#fff5c4',4.8);line(this.ways[1][1],'#f9ead0',3.6);c.setLineDash([])
  }
  if(this.activeStreet>=0){const path=this.streetPaths[this.activeStreet];fill(path,'#ffdc4329');line(path,'#f36930',3/k)}
  for(const l of this.visible){
   const group=this.works.get(l.id);if(!group)continue
   const work=group.find(v=>v.preview||v.media==='image')||group[0]
   const {b}=l
   c.save();c.clip(l.mask,'evenodd');fill(l.mask,'#ec8d43')
   if(work.preview||work.media==='image'){
    let img=this.thumbs.get(work.id);
    if(!img){img=new Image();img.onload=()=>this.invalidate();img.src=workURL(work.id,true);this.thumbs.set(work.id,img)}
    if(img.naturalWidth){const a=Math.max((b[2]-b[0])/img.width,(b[3]-b[1])/img.height);
     c.drawImage(img,(b[2]+b[0]-img.width*a)/2,(b[3]+b[1]-img.height*a)/2,img.width*a,img.height*a)}
   }
   line(l.mask,'#ff7526',4/k);c.restore()
  }
  c.restore()
  screen()
  this.pins=[]
  const items:{x:number;y:number;w:number;h:number;lot:Lot;sprite:number;label:string;small:boolean}[]=[]
  const tags:[number,number,string,number][]=[]
  if(!this.bare&&k>.054)for(const p of this.visible){
   if(this.works.has(p.id))continue;
   for(const [a,b,j] of p.t||[]){
    const [x,y]=this.view(a,b);if(x< -50||x>w+50||y< -50||y>h+50)continue
    const dim=fit((j>3?36:30)*(k/.175)**.72,11,100)
    items.push({x,y,w:dim,h:dim,sprite:j,lot:p,small:true,label:''})
   }
  }
  if(!this.bare)for(const [id,xx,yy,i,label] of g.icons){
   const p=g.lots[id];
   if(!seen(p.b)||this.works.has(p.id)||(!label&&k<.09))continue
   const [x,y]=this.view(xx,yy)
   const dim=fit((label?116:78)*(k/.18)**.7,19,225)
   const ratio=[.999,.88,1.03,1,.8,.86,.78,.85,.96][i],height=dim*ratio;
   items.push({x,y:y+height*.23,w:dim,h:height,sprite:i,lot:p,label,small:false})
  }
  items.sort((a,b)=>a.y-b.y)
  for(const item of items){
   const {x,y,w:dw,h:dh,sprite:i,lot,label,small}=item
   if(small){c.imageSmoothingEnabled=false;c.drawImage(this.decors[i],Math.round(x-dw/2),Math.round(y-dh*.85),dw,dh);continue}
   if(!this.atlas.naturalWidth)continue
   c.fillStyle='#60452e42';c.beginPath();c.ellipse(x,y-dh*.088,dw*.45,dh*.106,-.04,0,2*Math.PI);c.fill()
   const [ox,oy,sw,sh]=[[40,44,341,342],[430,34,398,345],[844,19,398,391],[10,428,390,392],[407,432,424,353],[849,449,393,341],[5,878,405,321],[411,856,416,365],[831,829,419,387]][i]
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(this.atlas,ox,oy,sw,sh,x-dw/2,y-dh,dw,dh)
   this.pins.push(item)
   if(label&&k>.064)tags.push([x,y+8,label,0])
  }
  for(const l of this.visible){
   if(!this.works.has(l.id))continue;
   const [x,y]=this.view(l.x,l.y),group=this.works.get(l.id)!;
   const r=l.r*k
   if(r<31){
    c.beginPath();c.arc(x,y,Math.min(4,r*.7),0,2*Math.PI);c.fillStyle='#352e25';c.fill()
    c.beginPath();c.arc(x,y,Math.min(2.8,r*.48),0,2*Math.PI);c.fillStyle='#ffab34';c.fill()
   }else tags.unshift([x,y,group.some(w=>w.media==='audio')?'♪ '+group.length:'▣ '+group.length,2])
  }
  const blocked:number[][]=[]
  const place=(x:number,y:number,tw:number,th:number)=>{
   const r=[x-tw/2-3,y-th/2-2,x+tw/2+3,y+th/2+2];
   if(blocked.some(b=>r[0]<b[2]&&r[2]>b[0]&&r[1]<b[3]&&r[3]>b[1]))return false
   blocked.push(r);return true
  }
  c.textAlign='center';c.textBaseline='middle'
  for(const [x,y,label,t] of tags){
   let f=k<.12?14:17;c.font=f+'px Fusion, sans-serif'
   let tw=Math.ceil(c.measureText(label).width)+16,th=23;if(!place(x,y,tw,th))continue
   c.fillStyle='#382e25';c.fillRect(Math.round(x-tw/2)-2,Math.round(y-th/2)-1,tw+4,th+5);
   c.fillStyle=t===2?'#ff9e42':'#fff7d9';c.fillRect(Math.round(x-tw/2),Math.round(y-th/2)+1,tw,th);
   c.fillStyle='#372c24';c.fillText(label,x,y+1)
  }
  function text(x:number,y:number,txt:string,size:number,co:string,bg:string,rad=0){
   c.save();c.font=size+'px Fusion,sans-serif';c.translate(x,y);c.rotate(rad);c.lineJoin='round'
   c.strokeStyle=bg;c.lineWidth=3.6;c.strokeText(txt,0,0);c.fillStyle=co;c.fillText(txt,0,0);c.restore()
  }
  if(k>.095){
   const shown=new Set<string>()
   for(const [n,pts] of g.routes){
    if(shown.has(n))continue
    const [a,b,ang,len]=routeAt(pts,.48);const [x,y]=this.view(a,b)
    if(x<40||x>w-40||y<28||y>h-25||len*k<97)continue
    if(this.pins.some(p=>Math.abs(x-p.x)<p.w*.63&&y>p.y-p.h-7&&y<p.y+12))continue
    if(!place(x,y,72,36))continue
    shown.add(n);text(x,y,n,14,'#5b493c','#fff5d7',Math.abs(ang)>Math.PI/2?ang-Math.PI:ang)
   }
  }
  for(const [str,u,v] of g.captions)if(['大龙湖','云龙湖','小南湖','九龙湖'].includes(str)&&k>=(str==='云龙湖'||str==='大龙湖'?.035:.158)){
   const [x,y]=this.view(u,v)
   if(place(x,y,80,26))text(x,y,str,fit(24*(k/.18)**.35,15,29),'#116c83','#b5f7eb')
  }
  if(k>.09)for(const i of [1,3,4,5,6]){
   const [a,b]=g.river[i];const [x,y]=this.view(a,b)
   if(i===3&&k<.22||i===5&&k<.23)continue
   if(place(x,y,95,33))text(x,y,'黄河故道',16,'#15748a','#c1f5e6',i===1?.38:i===3?.48:i===4?1.05:i===5?1.32:.64)
  }
  if(k>.1)for(const [u,v,angle] of [[322,1310,.33],[203,2584,-1.26],[-940,4496,-.68]]){
   const [x,y]=this.view(u,v)
   if(place(x,y,45,36))text(x,y,'奎河',15,'#15748a','#c1f5e6',angle)
  }
  if(k<.083||k>.29)for(const s of g.streets){
   if(!seen(s.b))continue;
   const [x,y]=this.view(s.x,s.y);
   if(place(x,y,92,44))text(x,y,s.n,k<.029?14:18,'#58513f','#fffae0')
  }
  this.refresh=false
 }
 run(t:number){
  if(this.destroyed)return;
  this.frame=requestAnimationFrame(now=>this.run(now))
  if(!this.refresh&&t-this.tick<67)return
  this.tick=t
  if(this.refresh)this.build()
  const c=this.c,k=this.cam.k,px=this.px;c.setTransform(1,0,0,1,0,0);c.drawImage(this.layer,0,0)
  const sel=this.picked||this.hover
  if(sel){
   c.setTransform(px*k,0,0,px*k,px*(this.w/2-this.cam.x*k),px*(this.h/2-this.cam.y*k))
   c.save();c.clip(sel.mask,'evenodd');c.fillStyle=this.works.has(sel.id)?'#fff6ce09':this.picked?'#f28b2637':'#fff28266';c.fill(sel.mask,'evenodd')
   c.strokeStyle='#8b441e';c.lineWidth=8/k;c.stroke(sel.shape);c.strokeStyle='#ffb632';c.lineWidth=5.4/k;c.stroke(sel.shape);c.restore()
  }
  if(k<.074||this.bare)return
  c.setTransform(px,0,0,px,0,0);const secs=this.noMotion?1:t/1000;
  // Small cars travel on measured road polylines, independently of parcel selection.
  this.g.routes.forEach((r,j)=>{
   if(j%2)return
   let [u,v,angle]=routeAt(r[1],((secs/(24+j%8)+j*.1395)%1))
   const [x,y]=this.view(u,v);if(x<0||x>this.w||y<0||y>this.h)return
   if(this.pins.some(p=>Math.abs(x-p.x)<p.w*.5&&y>=p.y-p.h&&y<=p.y+18))return
   c.save();c.translate(x,y);c.rotate(angle);let sc=fit(k*4.8,.45,1.8);c.scale(sc,sc);let len=j%6===0?21:13;
   c.fillStyle='#463e35';c.fillRect(-len/2,-4,len,8);c.fillStyle=['#ffcf43','#faf3e5','#e87d54','#64bfd2'][j/2%4];c.fillRect(-len/2+1,-4,len-2,6);c.fillStyle='#465962';c.fillRect(len/2-5,-3,3,4);c.fillRect(-len/2+2,-3,2,4);c.restore()
  })
  for(const [a,b,j] of [[-3465,671,0],[-3855,100,1],[3000,6640,2]]){
   const [x,y]=this.view(a+Math.sin(secs*.18+j)*85,b+Math.cos(secs*.18+j)*20)
   if(x<-80||x>this.w+80||y<0||y>this.h)continue;
   c.save();c.translate(x,Math.round(y+1.3*Math.sin(secs*2.5)));const sz=fit(k*5,.65,2.3);c.scale(sz,sz);
   c.fillStyle='#f6ffed';c.fillRect(-24,4,45,2);c.fillStyle='#334840';c.fillRect(0,-22,2,23)
   poly(c,[-16,0,17,0,10,6,-10,6],'#d67d39','#5d4231');poly(c,[-12,-3,-1,-22,-1,-3],'#fffef1','#d2f1e7');poly(c,[3,-3,3,-18,13,-3],'#ffac51','#e78041');c.restore()
  }
 }
}
