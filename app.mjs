import {canInvestigate,investigate,respond,frame,separate,coordinate} from './investigations.mjs?v=3'
import {neighborhood,slots,board} from './connections.mjs'
import icons from './icons.mjs'
import {loadImages,rose,drawMap} from './cartography.mjs?v=3'
import {parseChronicle,build,era,types,fmt,serial,byTime,threads,colors,scenarios,simulate,traverse,distance} from './engine.mjs?v=2'
const $=id=>document.getElementById(id)
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ico=n=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">'+icons[n]+'</svg>'
const btn=(act,icon,title,cls='square',txt='',extra='')=>'<button class="'+cls+'" data-do="'+act+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" '+extra+'>'+(icon?ico(icon):'')+txt+'</button>'
const tag=(txt)=>'<div class="eyebrow">'+txt+'</div>'
const keys={c:'Landmark',t:'Flag',p:'User',w:'Swords',i:'Lightbulb',r:'Ship',b:'ScrollText',a:'Shield',f:'User'}
const tint={c:'#f4cc83',t:'#65e2d6',p:'#f1cb84',w:'#ff8b7a',i:'#f5d18d',r:'#8dc2ff',b:'#8dc2ff',f:'#ffa497',a:'#ff8b7a'}
const stage=$('stage'),canvas=$('terrain'),ctx=canvas.getContext('2d'),fog=document.createElement('canvas')
const storeKey='humanity.atlas.v1'
let save={}
try{save=JSON.parse(localStorage.getItem(storeKey))||{}}catch{}
const options={grid:true,borders:true,names:true,routes:true,motion:!matchMedia('(prefers-reduced-motion)').matches,volume:24,archive:true,portrait:false,toured:false,focusMode:false,...save.options,music:save.options?.toured?save.options.music:true}
const music=$('music')
let db,lands={},snapshots=[],archiveReady=false,loading=true,items=[],known=new Set(save.known||[]),done=new Set(save.done||[])
let frontier=save.frontier||0,step=save.step||0,free=!!save.free,exact=save.exact,view='map',focus=null,card=false,mode='both',depth=2,filter='all',graph,query='',category='all',centerList=null,trace=null
let cam={x:55,y:28,z:18},scene=0,alternate=true,turns=0,aid=50,features=[],w=0,h=0,dpr=1,queued=false,opened=false
const year=()=>free&&exact?exact:db.years[step],last=()=>db.years.length-1
const snapshot=()=>snapshots.filter(y=>y<=year()).at(-1)
const current=()=>{
 if(!free||!exact)return db.batch(step)
 let pinned=db.core.filter(n=>n.y<=year()&&n.y>(db.years[step-1]??-3301))
 return pinned.length?pinned:db.core.filter(n=>n.y<=year()).slice(-3)
}
const get=id=>db.nodes.get(id)
const seen=n=>known.has(n.id)
const cleared=i=>db.batch(i).some(seen)
const available=n=>!!n&&(free||n.y<=db.years[frontier])
function persist(){
 try{localStorage.setItem(storeKey,JSON.stringify({known:[...known],saved:[...saved],recent,done:[...done],solved:[...solved],frontier,step:free?Math.min(frontier,save.chronStep??frontier):step,chronStep:free?save.chronStep:step,viewStep:step,free,exact,options}))}catch{}
}
let edge='',game=null,expanded=null
let solved=new Set(save.solved||[])
let notice
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(notice);notice=setTimeout(()=>$('toast').hidden=true,3200)}
function goFree(y=year()){
 if(!free)save.chronStep=step
 free=true;step=db.bucket(y);exact=y
}
function returnChronicle(){free=false;exact=null;step=Math.min(frontier,save.chronStep??frontier);focus=null;home()}
let pad=96,painted
const surface=$('surface')
const focused=()=>view==='map'&&options.focusMode
function layout(){
 const still=!options.motion||matchMedia('(prefers-reduced-motion: reduce)').matches
 const name=view+(still?' still':'')+(card?' details':'')+(focused()?' focused'+(edge?' show-'+edge:''):'')
 if(document.body.className!==name)document.body.className=name
 $('casePanel').hidden=view!=='investigation'
}
function setView(next){
 if(view===next)return
 view=next;edge='';layout()
 if(view!=='web')measureMap()
}
function setEdge(which){
 edge=which;layout()
 for(const el of $('edges').querySelectorAll('[data-id]'))el.setAttribute('aria-expanded',String(el.dataset.id===which))
}
function toggleFocus(){
 if(view!=='map')return
 options.focusMode=!options.focusMode
 setEdge('');measureMap()
 if(card)center(get(focus))
 else if(step===0&&Math.abs(cam.x-(w<700?59.2:55.9))<.001)fit()
 else bound()
 chrome();render();persist()
}
function edgeControls(){
 if(!focused())return ''
 const tab=(side,icon,label)=>btn('edge',icon,side==='top'?'Map menu · '+label:label,'edgeTab '+side,label+ico('ChevronDown'),
  'data-id="'+side+'" aria-controls="'+(side==='top'?'nav':'time')+'" aria-expanded="'+(edge===side)+'"')
 return '<div class="topEdge">'+tab('top','Menu',fmt(year()))+
  btn('conflicts','Swords','Find conflicts','square')+'</div>'+
  btn('focus','Minimize2','Exit focus mode','square leaveFocus')+tab('bottom','Hourglass','Timeline')
}
function measureMap(){
 w=stage.clientWidth;h=stage.clientHeight;dpr=Math.min(devicePixelRatio||1,navigator.deviceMemory<=2?1.25:matchMedia('(pointer:coarse)').matches?1.65:2)
 pad=Math.min(144,Math.ceil(w*.18))
 const cw=w+2*pad,ch=h+2*pad
 dpr=Math.min(dpr,Math.sqrt(5000000/(cw*ch)))
 canvas.style.cssText='inset:-'+pad+'px;width:'+cw+'px;height:'+ch+'px'
 if(canvas.width!==Math.round(cw*dpr))canvas.width=Math.round(cw*dpr)
 if(canvas.height!==Math.round(ch*dpr))canvas.height=Math.round(ch*dpr)
 ctx.setTransform(dpr,0,0,dpr,pad*dpr,pad*dpr)
}
function resize(){
 checkRotation()
 const rotated=w&&((w>h)!==(stage.clientWidth>stage.clientHeight))
 if(view==='web')w=stage.clientWidth
 else measureMap()
 if(!db)return
 if(game){game.resized=true;fitCase();render();return}
 if(view==='sim')fitSim()
 if(view==='map'){if(card&&focus)center(get(focus));else if(!opened||rotated||step===0)fit()}
 opened=true;chrome();render()
}
const project=(x,y)=>[(x-cam.x)*cam.z+w/2,(cam.y-y)*cam.z*1.12+h/2]
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const minZoom=()=>Math.min(w/356,h/153)
function fit(){
 let targets=current()
 if(year()===-3300){cam={x:w<700?59.2:55.9,y:w<700?33.2:28.7,z:Math.min(w/(w<700?49:69),h/26)};return}
 if(!targets.length)targets=[db.core.filter(n=>n.y<=year()).at(-1)]
 let xx=targets.map(n=>n.x),yy=targets.map(n=>n.z),lo=Math.min(...xx),hi=Math.max(...xx),bottom=Math.min(...yy),top=Math.max(...yy)
 cam={x:(lo+hi)/2,y:(bottom+top)/2+1,z:Math.min(29,(w-90)/(hi-lo+15),(h*.59)/(top-bottom+9))}
 cam.z=Math.max(minZoom(),cam.z)
 if(h<300&&w<800&&top-bottom>30)cam.y-=Math.min(15/cam.z,5)
}
function fitSim(){
 let s=scenarios[scene],xx=s.coords.map(p=>p[0]),yy=s.coords.map(p=>p[1])
 let box=w<760&&h>400?0:Math.min(390,w*.38)+42
 let z=Math.min(120,(w-box-115)/(Math.max(...xx)-Math.min(...xx)+3),(h*(!box?.26:.62))/(Math.max(...yy)-Math.min(...yy)+3))
 cam={x:(Math.max(...xx)+Math.min(...xx))/2-box/(2*z),y:(Math.max(...yy)+Math.min(...yy))/2-(!box?h*.25/z:0),z}
}
function center(n){
 const sheet=w<760&&!matchMedia('(max-height:550px) and (orientation:landscape)').matches
 cam.z=Math.max(cam.z,Math.min(36,w/25))
 cam.x=n.x+(card&&!sheet?Math.min(390,w*.40)*.54/cam.z:0)
 cam.y=n.z-(card&&sheet?(h*.21)/cam.z:0)
}
function home(){setView('map');card=false;focus=null;trace=null;fit();chrome();render()}
function move(t){
 $('toast').hidden=true
 if(!free&&t>frontier){
  if(step!==frontier||!cleared(frontier)||t>frontier+1){
   if(step!==frontier){move(frontier);return}
   toast('Inspect a glowing site from this period to unlock the next step.');if(view!=='map')home();else{card=false;focus=null;fit();chrome();draw()}return
  }
  frontier=Math.min(last(),t)
 }
 step=clamp(t,0,last());exact=null;focus=null;card=false;trace=null
 if(view==='web'){focus=current()[0]?.id;resetGraph()}else fit()
 persist();chrome();render()
}
function inspect(id,preview=false){
 let n=get(id);if(!n)return
 if(!available(n)&&view!=='web'){toast('This entry is ahead of your chronicle.');return}
 if(!free&&available(n)){
  let num=known.size
  known.add(id)
  if(num!==known.size&&db.batch(frontier).some(a=>a===n)&&!db.batch(frontier).some(a=>a!==n&&seen(a)))toast(frontier===last()?'Chronicle complete · Explore any year':'Discovery recorded · Next period unlocked')
 }
 if(view==='sim')setView('map')
 if(view==='map'&&!(n.snaps?.includes(snapshot()))&&(n.y>year()||db.bucket(n.y)!==step||free&&n.y!==year())){
  step=db.bucket(n.y);exact=free?n.y:null
 }
 if(focus!==id||!card)expanded=null
 focus=n.id;card=true;remember(id)
 if(view==='web'){if(!preview)resetGraph()}
 else center(n)
 persist();chrome();render()
 accent(n)
}
function accent(n){
 if(!options.motion||navigator.deviceMemory<=2||matchMedia('(prefers-reduced-motion: reduce)').matches||!['w','c','i','a'].includes(n.k))return
 const pin=document.querySelector(view==='web'?'.centralNode':'.pin.focus')
 if(!pin||!pin.animate)return
 const flare=document.createElement('b')
 flare.className='flare '+('wa'.includes(n.k)?'clash':'rise')
 pin.append(flare)
 const effect=flare.animate('wa'.includes(n.k)?
  [{opacity:0,transform:'scale(.8)'},{opacity:.8,offset:.22},{opacity:0,transform:'scale(1.42)'}]:
  [{opacity:0,transform:'translateY(7px)'},{opacity:.92,offset:.35},{opacity:0,transform:'translateY(-16px)'}],
  {duration:520,easing:'ease-out'})
 effect.onfinish=()=>flare.remove()
}
function draw(){
 if(queued)return
 queued=true;requestAnimationFrame(()=>{queued=false;render()})
}
// The navigation, compass and time rail can survive story changes. Keep
// their DOM (including keyboard focus) until the inputs actually change.
let navView='',timelineKey=''
const compass=rose()
function chrome(){
 layout()
 if(game)return
 if(navView!==view+focused()){
  navView=view+focused()
  timelineKey=''
  $('nav').innerHTML=[['map','Map','World Map'],['web','Network','Connections'],['sim','GitFork','Sandbox']].map(([k,i,t])=>btn(k,i,t,k===view?'active':'',t,k===view?'aria-current="page"':'')).join('')
  const focusToggle=view==='map'?btn('focus',focused()?'Minimize2':'Maximize2',focused()?'Exit focus mode':'Focus mode','focusToggle',
  '<span>'+(focused()?'Exit focus':'Focus')+'</span>','aria-pressed="'+!!focused()+'"'):''
  $('tools').innerHTML=focusToggle+btn('search','Search','Search history')+btn('journal','BookMarked','Reading list')+btn('help','CircleHelp','How to play')+'<span class="vr"></span>'+btn('music',music.paused?'VolumeX':'Volume2','Toggle music')+btn('settings','Settings','Settings')
  syncSound()
 }
 const hasCompass=view==='map'&&!card&&!focused()
 if(hasCompass!==!!$('rose').firstChild)$('rose').innerHTML=hasCompass?compass:''
 if(focused()||$('edges').firstChild)$('edges').innerHTML=edgeControls()
 let y=year(),count=current().filter(seen).length
 $('epoch').innerHTML=view==='map'&&!focused()?'<div class="eyebrow">'+era(y)+'</div><h1>'+Math.abs(y)+' <small>'+(y<0?'BCE':'CE')+'</small></h1>'+btn('period','Compass','Explore this period','',free?'Explore this period':count+' / '+current().length+' sites discovered'):''
 $('guide').innerHTML=view==='map'&&!focused()&&!card&&!free?(step===0&&!count?ico('MousePointerClick')+'Select a glowing civilization to begin':!count?ico('Compass')+'Inspect a new site to advance':step===last()?ico('Check')+'Chronicle complete':ico('Unlock')+'Next period unlocked'):''
 if(view==='map'&&!focused()&&!card&&free)$('guide').innerHTML=btn('journal','BookMarked','Today’s pick and reading list','dailyPick','Today’s pick <span>'+esc(dailyPick().name)+'</span>')
 $('controls').innerHTML=view==='web'?'':'<div class="lefttools">'+(view==='map'?btn('layers','Layers','Map layers','pill','Layers '+ico('ChevronDown'))+btn('world','Globe2','Global view','boxwrap square pill'):'')+'</div><div class="maptools"><div class="box">'+btn('fit','Crosshair','Recenter view')+'</div><div class="box">'+btn('plus','Plus','Zoom in')+btn('minus','Minus','Zoom out')+'</div></div>'
 if(view!=='web')$('graphbar').replaceChildren()
 $('card').hidden=!card
 if(card)showCard()
 if(view==='sim'){showSim();return}
 $('sim').innerHTML=''
 if(view==='web'){graphTools();return}
 const key=[w,step,y,free].join(',')
 if(key===timelineKey){
  // The browser may have moved the thumb to a locked period.
  $('scrub').value=step;$('scrub').setAttribute('aria-valuetext',fmt(y))
  $('time').querySelector('.handle').style.left=100*step/last()+'%'
  return
 }
 timelineKey=key
 let ys=db.years,p=100*step/last(),ticks=''
 let gaps=w<550?4:w<800?5:w<1100?6:w<1350?7:9
 let marks=Array.from({length:gaps+1},(_,i)=>Math.round(i*last()/gaps))
 
 for(let i=0;i<=last();i++){
  let major=marks.includes(i),label=major?(i===last()?'Present':ys[i]<0?fmt(ys[i]):ys[i]+' CE'):''
  ticks+='<b class="tick '+(major?'big':i%2===0?'med':'')+'" style="left:'+100*i/last()+'%">'+(major?'<i>'+label+'</i>':'')+'</b>'
 }
 const delta=Math.abs(serial(ys[Math.min(last(),step+1)])-serial(y))
 $('time').innerHTML='<div class="tempo">'+btn('prev','ChevronLeft','Previous period','back','',step?'':'disabled')+'<button class="mode" data-do="timeline"><span class="row">'+(free?'Free Explore':'Chronicle')+ico('ChevronDown')+'</span><small>'+(delta?'Step +'+delta+' yrs':'Present day')+'</small></button></div><div class="track"><div class="rail"></div><div class="progress" style="width:'+p+'%"></div><div>'+ticks+'</div><div class="handle" style="left:'+p+'%"></div><input type="range" id="scrub" aria-label="Timeline" min="0" max="'+last()+'" value="'+step+'" aria-valuetext="'+fmt(y)+'"></div>'+btn(step===last()?'period':'next',null,step===last()?'Explore sites':'Advance time','main','<span>'+(step===last()?'Explore sites':'Advance time')+'</span>'+ico(step===last()?'Compass':'ChevronsRight'))
}
const art=i=>'<svg class="art" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">'+(i?'<path d="M5 41h38M8 39V19h7v20m18 0V19h7v20M6 19l5.5-9L17 19zm25 0 5.5-9 5.5 9zM15 25h18m-18 5h18M19 25V15l5-8 5 8v10m-10-9h10m-8 23v-4a3 3 0 016 0v4M11.5 23v4m25-4v4M24 19v3M7 33h8m18 0h8"/>':'<path d="M3 39h42M5 38v-7h38v7M10 31v-7h28v7M15 24v-7h18v7M19 17V9h10v8M17 9h14M23 12v5m3-5v5M13 27v2m21-2v2M8 34v3m32-3v3M16 39l6-22m4 0 6 22M19 35h10m-9-4h8m-7-4h6m-5-4h4"/><path d="M10 20l-3-3m31 3 3-3M12 14l-1-3m25 3 1-3"/>')+'</svg>'
// Reserve all pins and controls first. The map's own labels use the same
// occupied rectangles, including rotated sea names and territory labels.
const measure=document.createElement('canvas').getContext('2d')
function obstacles(){
 const origin=stage.getBoundingClientRect(),used=[]
 for(let el of stage.querySelectorAll('#rose,#epoch,#guide,#card,#controls>*,#sim,#edges>*')){
  const r=el.getBoundingClientRect()
  if(r.width&&r.height)used.push([r.x-origin.x+r.width/2,r.y-origin.y+r.height/2,r.width/2+5,r.height/2+5])
 }
 return used
}
function placeLabel(used,x,y,text,radius,font=12,limit=182){
 measure.font='500 '+font+'px Inter'
 const tw=Math.min(limit,Math.ceil(measure.measureText(text).width)+16)
 const rx=tw/2+3,ry=(tw===limit?font*2.6:font*1.3)/2+6
 for(const [dx,dy] of [[0,radius+ry],[0,-radius-ry],[radius+rx,0],[-radius-rx,0],[rx*.64,radius+ry],[-rx*.64,radius+ry],[rx*.64,-radius-ry],[-rx*.64,-radius-ry]]){
  const a=x+dx,b=y+dy
  if(a-rx<2||a+rx>w-2||b-ry<2||b+ry>h-2)continue
  if(used.some(p=>Math.abs(p[0]-a)<rx+p[2]&&Math.abs(p[1]-b)<ry+p[3]))continue
  used.push([a,b,rx,ry])
  return 'style="--dx:'+dx+'px;--dy:'+dy+'px;width:'+tw+'px;font-size:'+font+'px"'
 }
 return ''
}
function mapPins(list){
 const opening=year()===-3300,cells=new Map(),grid=new Map()
 const size=Math.max(46,(cam.z<8?60:cam.z<29?52:43)*.87)
 let html=''
 let sorted=[...list].sort((a,b)=>(a.id===focus?-10:b.id===focus?10:0)||Number(b.core||0)-Number(a.core||0)||Number(seen(a))-Number(seen(b)))
 for(let n of sorted){
  let [x,y]=project(n.x,n.z)
  if(x< -pad||x>w+pad||y< -pad||y>h+pad)continue
  // Only the nine cells around a candidate can contain a matching pin.
  // Retain the earliest eligible pin so selected and guided sites still win.
  const i=Math.floor(x/size),j=Math.floor(y/size)
  let nearest
  if(!(opening&&cam.z>5)){
   for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
    const bucket=grid.get(u+':'+v)
    if(bucket)for(const spot of bucket){
     if((!nearest||spot.order<nearest.order)&&(x-spot.x)**2+(y-spot.y)**2<size*size)nearest=spot
    }
   }
  }
  const k=nearest?.n.id??n.id
  if(!cells.has(k)){
   const spot={x,y,n,list:[],order:cells.size},key=i+':'+j
   cells.set(k,spot)
   if(!grid.has(key))grid.set(key,[])
   grid.get(key).push(spot)
  }
  cells.get(k).list.push(n)
 }
 groups=[]
 const controls=obstacles(),used=controls.slice()
 for(const {x,y,n,list} of cells.values()){
  const r=opening&&cam.z>5?46:list.length>1||n.core||n.id===focus?25:15
  used.push([x,y,r,r])
  if(opening&&cam.z>5)used.push([x,y+(h<360?53:77),90,25])
 }
 for(let {x,y,n,list:group} of cells.values()){
  if(!opening&&!n.core&&n.id!==focus&&controls.some(b=>Math.abs(b[0]-x)<b[2]+20&&Math.abs(b[1]-y)<b[3]+20))continue
  let isCore=n.core,hero=opening&&isCore&&cam.z>5,selected=n.id===focus,cluster=group.length>1&&!hero&&!selected
  let col=hero&&n.id==='harappa'?'#79eee0':!free&&seen(n)?'#7fe6de':tint[n.k]
  const label=hero?'':!cluster&&(selected||isCore)?placeLabel(used,x,y,n.name,27,w<760?11:12):''
  let act='node',text=n.name,cls='pin '+(hero?'great':cluster?'cluster':!isCore?'tiny':!seen(n)&&label?'new':!label?'silent':'')
  let body=hero?art(n.id==='harappa')+'<b class="echo"></b><i class="gem a"></i><i class="gem b"></i><i class="gem c"></i><i class="gem d"></i>':cluster?group.length:ico(keys[n.k])
  let id=n.id
  if(cluster){id=groups.push(group)-1;act='cluster';text=group.length+' entries near '+n.name}
  if(hero||label)body+='<span class="tag" '+label+'>'+esc(n.name)+(hero?'<small>'+(n.id==='uruk'?'Uruk':'Harappa')+'</small>':'')+'</span>'
  html+='<button data-do="'+act+'" data-id="'+esc(id)+'" aria-label="'+esc(text)+'" class="'+cls+(selected?' focus':'')+(!free&&seen(n)&&!cluster?' seen':'')+'" style="--c:'+col+';left:'+x+'px;top:'+y+'px">'+body+'</button>'
 }
 $('pins').innerHTML=html
 return used
}
let groups=[]
function render(){
 if(!db)return
 if(wheelTimer){clearTimeout(wheelTimer);wheelTimer=0}
 surface.style.transform='';painted={...cam};features=[]
 if(view==='web'){renderGraph();return}
 if(game){renderCaseMap();return}
 let routes=[],now=current(),sim=view==='sim'?{scene:scenarios[scene],results:simulate(scenarios[scene],alternate,turns,aid)}:null
 let env={ctx,w,h,pad,cam,opts:options,db,known:free||sim?[]:[...known].map(get).filter(n=>n&&n.y<=year()),year:year(),lands:lands[snapshot()],projection:project,current:now,focus,sim,clear:free,fog,features,routes}
 if(sim){
  const points=sim.scene.coords.map(p=>project(...p)),used=obstacles()
  for(const [x,y] of points)used.push([x,y,8,8])
  $('pins').innerHTML=points.map(([x,y],i)=>{
   const name=sim.scene.sites[i],label=placeLabel(used,x,y,name,10,w<760?10:12)
   return '<div class="spot" style="left:'+x+'px;top:'+y+'px;--c:'+(sim.results.land[i]?'#ff9e90':'#75f4e3')+'">'+(label?'<span '+label+'>'+esc(name)+'</span>':'')+'</div>'
  }).join('')
  $('lines').replaceChildren();drawMap(env);return
 }
 let arcs=''
 let pts=now.slice()
 if(archiveReady&&options.archive&&cam.z>=17&&year()!==-3300){
  const t=db.years[step-1]??-3301,until=year()
  let minX=cam.x-(w/2+pad)/cam.z,maxX=cam.x+(w/2+pad)/cam.z,minY=cam.y-(h/2+pad)/cam.z,maxY=cam.y+(h/2+pad)/cam.z
  for(let x=Math.floor(minX/5);x<=Math.floor(maxX/5);x++)for(let y=Math.floor(minY/5);y<=Math.floor(maxY/5);y++)
   for(let n of db.cells.get(x+':'+y)||[])if(!n.core&&n.y>t&&n.y<=until&&n.k!=='f'&&n.k!=='a'&&n.k!=='c'&&(free||env.known.some(p=>(p.x-n.x)**2+(p.z-n.z)**2<144)))pts.push(n)
 }
 if(focus&&!pts.includes(get(focus)))pts.unshift(get(focus))
 if(focus&&view==='map'){
  let n=get(focus),p=project(n.x,n.z)
  let near=[...(db.incoming.get(focus)||[]),...(db.outgoing.get(focus)||[])].filter(e=>!['l','a','f'].includes(e.kind)).slice(0,14)
  for(let e of near){
   let other=get(e.to===focus?e.from:e.to)
   if(other.y>year()||(!free&&!seen(other)))continue
   const [x,y]=project(other.x,other.z)
   if(Math.hypot(x-p[0],y-p[1])<45||x<0||x>w||y<0||y>h)continue
   if(!pts.includes(other))pts.push(other)
   arcs+='<path d="M'+p.join(' ')+' Q'+((p[0]+x)/2)+' '+((p[1]+y)/2-32)+' '+x+' '+y+'" fill="none" stroke="'+colors[e.kind]+'" stroke-opacity=".85" '+(e.kind==='h'?'stroke-dasharray="5 4"':'')+' stroke-width="1.7"/>'
  }
 }
 env.blocked=mapPins(pts)
 drawMap(env)
 $('lines').innerHTML=arcs+routes.map(({route,col})=>'<polyline points="'+route.map(a=>project(...a).join(',')).join(' ')+'" fill="none" stroke="'+col+'" stroke-width="2.5" class="flow"/>').join('')
}
let trail=[],pages=[0,0],indexGraph
function resetGraph(){
 const n=get(focus)||current()[0]||db.core.filter(a=>a.y<=year()).at(-1)
 focus=n.id
 graph=neighborhood(db,focus,filter)
 pages=[0,0]
}
function renderGraph(){
 if(!graph)resetGraph()
 $('graphbar').innerHTML=board({w,h:stage.clientHeight,rails:graph,pages,n:get(focus),canBack:trail.length,available,btn,ico,esc,keys,tint})
}
function graphTools(){
 const count=graph[0].length+graph[1].length
 $('time').innerHTML=btn('backmap','Map','Show on map','pill','Map')+
  '<div id="webhint">'+btn('browse','Search','Browse connections','secondary','Browse <span>'+count+' direct</span>')+
  btn('context',filter==='all'?'Eye':'Filter','Include or hide context','pill',filter==='all'?'All types':'Solid only')+'</div>'+
  '<div class="key"><span>Relationship</span><span>Context or participation</span></div>'+
  btn('trace','Route','Trace a chain','main','Trace a chain')
}
function follow(id,back=false){
 if(!get(id))return
 if(!back&&id!==focus)trail.push({id:focus,pages:pages.slice()})
 if(trail.length>120)trail.shift()
 focus=id;card=false;resetGraph()
 if(back)pages=back.pages
 chrome();renderGraph();accent(get(focus))
}
function pageRail(i,d){
 const next=pages[i]+d
 if(next<0||next*slots(w,stage.clientHeight).rows>=graph[i].length)return
 pages[i]=next;renderGraph()
}
function browse(){
 showModal('Browse connections','<div class="searchbar">'+ico('Search')+'<input id="connectionsQuery" aria-label="Find a connection" placeholder="Find a person, place or event" autocomplete="off"></div><div class="row filters">'+
 '<select id="depth" aria-label="Number of steps">'+[[1,'Direct'],[2,'Two steps'],[1000,'All steps']].map(([v,t])=>'<option value="'+v+'" '+(depth===v?'selected':'')+'>'+t+'</option>').join('')+'</select>'+
 '<select aria-label="Direction" id="direction">'+[['both','Both ways'],['past','Incoming'],['future','Outgoing']].map(([v,t])=>'<option value="'+v+'" '+(mode===v?'selected':'')+'>'+t+'</option>').join('')+'</select></div><p id="matches"></p><div id="connectionsList"></div>',esc(get(focus).name))
 buildIndex()
}
function buildIndex(){
 indexGraph=traverse(db,focus,depth,mode,filter,Infinity)
 const edges=new Map()
 for(let e of indexGraph.edges){
  if(indexGraph.parent.get(e.from)===e.to)edges.set(e.from,e)
  if(indexGraph.parent.get(e.to)===e.from)edges.set(e.to,e)
 }
 indexGraph.entries=Array.from(indexGraph.parent.keys(),get)
 indexGraph.edgesById=edges
 connectionResults()
}
function connectionResults(page=0){
 const key=normalize($('connectionsQuery').value.trim())
 let list=indexGraph.entries.filter(n=>!key||searchText(n).includes(key))
 const len=list.length,start=page*24
 $('matches').textContent=(len?start+1+'–'+Math.min(start+24,len)+' of '+len:'No matching')+' connections'+(filter==='all'?'':' · Solid only')
 $('connectionsList').innerHTML=list.slice(start,start+24).map(n=>{
  const level=indexGraph.levels.get(n.id),dist=Math.abs(level),e=indexGraph.edgesById.get(n.id)
  return row(n,e?.kind,'indexFocus', (level<0?'Incoming':'Outgoing')+' · '+dist+(dist===1?' step':' steps')+(dist>1?' via '+esc(get(indexGraph.parent.get(n.id)).name):''))
 }).join('')+'<div class="actions">'+(page?btn('indexPage','ChevronLeft','Previous page','secondary','Previous','data-id="'+(page-1)+'"'):'')+(len>start+24?btn('indexPage','ChevronRight','Next page','secondary','Next','data-id="'+(page+1)+'"'):'')+'</div>'
 $('modal').scrollTop=0
}
function openIndexed(id){
 let path=[]
 for(let p=indexGraph.parent.get(id);p&&p!==focus;p=indexGraph.parent.get(p))path.push({id:p,pages:[0,0]})
 trail.push({id:focus,pages:pages.slice()},...path.reverse())
 follow(id,{pages:[0,0]})
}
const refs={
 uruk:'https://www.metmuseum.org/essays/the-origins-of-writing',harappa:'https://www.harappa.com/answers/how-old-oldest-ancient-indus-writing',alex:'https://www.worldhistory.org/timeline/aristotle/',caesar:'https://lexundria.com/plut_caes/1.11.3/prr',sykes:'https://www.gov.il/en/pages/sykes-picot-agreement',missile:'https://history.state.gov/milestones/1961-1968/cuban-missile-crisis',invasion:'https://www.cfr.org/global-conflict-tracker/conflict/political-instability-iraq',arab:'https://www.un.org/unispal/en/timeline',hormuz:'https://dppa.un.org/en/node/137371',tikal:'https://whc.unesco.org/en/list/064/',edicts:'https://www.worldhistory.org/Edicts_of_Ashoka/',makasar:'https://www.nma.gov.au/defining-moments/resources/trade-with-the-makasar',aot:'https://teara.govt.nz/en/map/1772/the-direction-and-timing-of-settlement',Q160077:'https://www.ebsco.com/research-starters/history/siege-constantinople-1453/',Q179670:'https://www.museoliber.org/en/permanent-collection/main-pieces/battle-of-gaugamela/',damascus:'https://www.ungeneva.org/ar/news-media/press-briefing/2024/12/un-geneva-press-briefing-1',june:'https://dppa.un.org/en/speeches-and-statements/usg-dicarlo-urges-both-israel-and-iran-to-exercise-maximum-restraint'
}
const sources={people:['Pantheon 1.0','https://pantheon.world/data/datasets'],battles:['Every Battle · Wikidata','https://github.com/Tristan-Hotham/every-battle'],waratlas:['The War Atlas','https://github.com/Purcell-Analytics/war_atlas_data'],invent:['Inventions Map','https://github.com/Tristan-Hotham/inventions-map'],early:['Early Innovations','https://github.com/Tristan-Hotham/inventions-map'],lands:['Historical Basemaps','https://github.com/aourednik/historical-basemaps']}
const external=(url,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+ico('ArrowUpRight')+'</a>'
function row(n,rel='',act='node',extra=''){
 return '<button class="entry" data-do="'+act+'" data-id="'+esc(n.id)+'" style="--c:'+(colors[rel]||tint[n.k])+'">'+ico(keys[n.k])+'<span>'+esc(n.name)+'<small>'+fmt(n.y)+' · '+(threads[rel]||types[n.k])+'</small>'+(extra?'<small>'+extra+'</small>':'')+'</span>'+ico(available(n)?'ChevronRight':'Lock')+'</button>'
}
function section(title,arr,isIn=false){
 if(!arr.length)return ''
 return '<div class="section">'+tag(title+' · '+arr.length)+arr.slice(0,6).map(e=>row(get(isIn?e.from:e.to),e.kind)).join('')+(arr.length>6?btn('links',null,'View all connections','more','View all '+arr.length+' connections','data-id="'+title+'"'):'')+'</div>'
}
function linksFor(n){
 let p=db.incoming.get(n.id)||[],f=db.outgoing.get(n.id)||[],context=e=>['a','l','h','f'].includes(e.kind)
 return {'Outgoing connections':f.filter(e=>!context(e)),'Incoming connections':p.filter(e=>!context(e)),'Related history':f.filter(context),'Background':p.filter(context)}
}
function showCard(){
 const n=get(focus)
 if(!n)return
 const eligible=view==='map'&&canInvestigate(n)
 const brief=eligible&&['w','a'].includes(n.k)&&expanded!==n.id
 const investigateButton=eligible?btn('investigate',solved.has(n.id)?'Repeat':'Compass','Investigate','main',solved.has(n.id)?'Replay':'Investigate'):''
 const launch=eligible?'<div class="actions investigateActions">'+investigateButton+
  (brief?btn('expand','BookOpen','Read story','secondary','Read'):'')+'</div>':''
 const locked=!available(n),sc=scenarios.findIndex(a=>a.id===focus)
 let links=brief?{}:linksFor(n),coreSrc=refs[n.id]||(/^Q\d+$/.test(n.id)?'https://www.wikidata.org/wiki/'+n.id:'https://openstax.org/details/books/world-history-volume-'+(n.y<1450?1:2))
 let citation=n.core?external(coreSrc,refs[n.id]?'Further reading':n.id.startsWith('Q')?'Wikidata':'World History · Further reading'):external(n.url||sources[n.src][1],n.url?'Record · '+sources[n.src][0]:sources[n.src][0])
 let date=n.y<-500&&!n.id.startsWith('Q')?'c. ':''
 let related=brief?[]:db.local(n,4).filter(a=>(a.y<=year()||free)&&a.core).sort((a,b)=>distance(n,a)-distance(n,b)).slice(0,3)
 const was=!brief&&$('card').dataset.n===n.id?$('card').scrollTop:0
 $('card').classList.toggle('brief',brief)
 $('card').dataset.n=n.id
 $('card').innerHTML='<div class="spread">'+tag((locked?'Preview · ':'')+types[n.k])+'<div class="row">'+saveButton()+btn('close','X','Close details')+'</div></div><h2>'+esc(n.name)+'</h2><div class="date">'+date+fmt(n.y)+(n.end&&n.end!==n.y?' – '+fmt(n.end):'')+'</div><div class="place">'+ico('MapPin')+esc(n.place)+'</div>'+launch+(brief?'':'<p>'+esc(n.desc)+'</p>'+(n.prec?'<small>Location '+(['own','exact'].includes(n.prec)?'from the event record':'approximated from a place record')+'</small>':'')+(n.snaps?'<small>Mapped in '+[...new Set(n.snaps)].map(fmt).join(', ')+'</small>':'')+'<div class="actions">'+(view==='web'?btn('backmap','Map','Show on map','main',locked?'Explore this year':'Show on map'):btn('web','Network','Connections','main','Connections'))+btn('near','LocateFixed','Nearby history','secondary','Nearby')+'</div>'+(sc>=0?btn('what','GitFork','Change the outcome','secondary full','Change the outcome','data-id="'+sc+'"'):'')+Object.entries(links).map(([k,a])=>section(k,a,['Incoming connections','Background'].includes(k))).join('')+(related.length?'<div class="section">'+tag('Nearby through time')+related.map(a=>row(a)).join('')+'</div>':'')+'<div class="credit">'+citation+(n.wa?' '+external('https://thewaratlas.co/battles/'+n.wa,'War Atlas'):'')+'</div>')
 $('card').scrollTop=was
}
// Investigations borrow the map without changing the user's date, Chronicle
// gate or camera. Only explicitly opening another record leaves that date.
const letters='ABC'
const caseRound=()=>game.story[game.step]
const casePoints=()=>caseRound()?.choices??game.order.map(q=>q.node)
function fitCase(){cam=frame(casePoints(),w,h)}
function startCase(){
 const n=get(focus)
 if(view!=='map'||!canInvestigate(n))return
 game=investigate(db,n)
 game.camera={...cam}
 card=false;$('card').hidden=true;$('toast').hidden=true
 setView('investigation');fitCase();casePanel();render()
}
function leaveCase(id){
 const previous=game.camera,resized=game.resized
 game=null;cam=previous;card=true;expanded=focus
 $('casePanel').replaceChildren()
 setView('map')
 if(id&&id!==focus){gotoMap(get(id));return}
 if(resized)center(get(focus))
 chrome();render()
 $('card').querySelector('[data-do="investigate"]')?.focus({preventScroll:true})
}
function casePanel(){
 const {root,step,order,sorted,correction}=game
 const q=caseRound(),complete=sorted.length===order.length,locate=q?.kind==='site'
 const panel=$('casePanel')
 const matched=q?.solved
 let title,body='',buttons='',note=''
 const letter=(i,text,style='',extra='')=>btn('choose',null,letters[i]+' · '+text,'answer '+style,
  '<b>'+letters[i]+'</b><span>'+esc(text)+'</span>','data-id="'+i+'" '+extra)
 const pivot=complete?scenarios.findIndex(a=>a.id===root.id):-1
 if(complete){
  title='Timeline rebuilt'
  body='<div class="evidenceList">'+sorted.map(a=>row(a.node,'','caseRecord',esc(a.label))).join('')+'</div>'
  note='Follow an entry to explore it. Locked dates open in Free Explore.'
  buttons=(pivot<0?'':btn('caseScenario','GitFork','Try another outcome in Sandbox','secondary','What if?','data-id="'+pivot+'"'))+
   btn('caseExit','BookOpen','Read story','main','Read story')
 }else if(!q){
  title='What came first?'
  body='<p>Pick the three records in order, starting with the earliest.</p><div class="answers">'+order.map((a,i)=>{
   const num=sorted.indexOf(a),revealed=num>=0
   return letter(i,a.node.name+(revealed?' · '+fmt(a.node.y):''),revealed?'correct':correction===a?'miss':'',revealed?'disabled':'')
  }).join('')+'</div>'
  if(correction)note=fmt(correction.node.y)+' is too late. Find an earlier record.'
  else if(sorted.length)note=sorted.length+' of 3 placed. Find the next record.'
  if(game.orderHint)note=order.map((a,i)=>letters[i]+' · '+fmt(a.node.y)).join('   /   ')
  buttons=btn('hint','Lightbulb','Show dates','secondary','Show dates')
 }else if(matched){
  title=q.node.name
  body='<div class="evidenceDate">'+ico('Check')+fmt(q.node.y)+' · '+esc(q.label)+'</div><p>'+esc(q.node.desc)+'</p>'
  note=q.kind==='compare'?'Compare the dates. The atlas makes no claim that one caused the other.':
   q.kind==='h'?'This link gives historical context. Other factors also shaped events.':
   q.kind==='a'?'The archive groups these records in the same campaign.':
   locate&&root.prec&&!['own','exact'].includes(root.prec)?'The location is approximate.':q.node.place
  buttons=btn('caseNext','ArrowRight',step===2?'Rebuild timeline':'Next clue','main',step===2?'Rebuild timeline':'Next clue')
 }else{
  title=locate?'Find the site':q.kind==='compare'?'Compare the evidence':q.direction+' history'
  const prompt=locate?(root.k==='a'?'Find the earliest indexed site for this campaign.':'Which pin marks this entry?')+' '+root.place:
   q.prompt||'Which record fits this clue?'
  body='<p>'+esc(prompt)+'</p>'+(!locate&&!q.prompt?'<blockquote>'+esc(q.node.desc)+'</blockquote>':'')+
   '<div class="answers'+(locate?' locations':'')+'">'+q.choices.map((n,i)=>{
    const missed=q.misses.has(i)
    return letter(i,locate?coordinate(n):n.name,missed?'miss':'',missed?'disabled':'')
   }).join('')+'</div>'
  if(q.misses.size){
   const wrong=q.choices[Array.from(q.misses).at(-1)]
   note=locate?'That pin marks '+wrong.name+'. Try '+bearing(wrong,q.node)+'.':
    wrong.name+' · '+fmt(wrong.y)+'. '+wrong.desc
  }else if(locate)note='Tap a pin on the map or pick its letter.'
  if(q.hinted)note=(q.misses.size?note+' ':'')+q.hint
  buttons=btn('hint','Lightbulb','Hint','secondary','Hint')
 }
 const status=complete?'Case solved':q?'Clue '+(step+1)+' of 3':'Final step'
 panel.innerHTML='<div class="spread">'+tag(status)+'<div class="row">'+btn('music','Volume2','Toggle music')+btn('caseExit','X','Exit investigation')+'</div></div>'+
  '<div class="caseProgress">'+[0,1,2,3].map(i=>'<i class="'+(complete||step>i||step===i&&matched?'filled':step===i?'current':'')+'"></i>').join('')+'</div>'+
  '<div class="caseSubject">'+esc(root.name)+' · '+fmt(root.y)+'</div>'+
  '<section aria-live="polite" aria-atomic="true"><h2 tabindex="-1">'+esc(title)+'</h2>'+body+
  (note?'<div class="clueNote">'+esc(note)+'</div>':'')+'</section>'+
  '<div class="caseActions">'+(pivot>=0?'':btn('caseFit','Crosshair','Recenter clues','secondary','Recenter'))+buttons+'</div>'
 panel.scrollTop=0
 syncSound()
 panel.querySelector('h2').focus({preventScroll:true})
}
function bearing(a,b){
 const dir=['east','northeast','north','northwest','west','southwest','south','southeast']
 return dir[(Math.round(Math.atan2(b.z-a.z,b.x-a.x)*4/Math.PI)+8)%8]
}
function caseAction(action,id){
 const q=caseRound()
 switch(action){
  case 'music':prefMusic(!options.music||pendingSound);return
  case 'caseExit':leaveCase();return
  case 'caseRecord':leaveCase(id);return
  case 'caseScenario':
   if(scenarios[id]?.id!==game.root.id)return
   game=null;$('casePanel').replaceChildren()
   turns=0;aid=50;alternate=true;openSim(id);return
  case 'caseFit':fitCase();render();return
  case 'hint':
   if(q)q.hinted=true
   else game.orderHint=true
   break
  case 'caseNext':
   if(!q?.solved)return
   game.step++;fitCase();casePanel();render();return
  case 'choose':
   if(q?.solved||game.sorted.length===3)return
   respond(game,+id)
   if(game.sorted.length===3){solved.add(game.root.id);persist()}
   break
  default:return
 }
 casePanel()
 // Only the three markers change on a guess. Reuse the terrain.
 casePins()
}
function casePins(){
 const q=caseRound(),pts=casePoints()
 const placed=separate(pts.map(n=>project(n.x,n.z)),w,h)
 let lines=''
 const blocked=placed.map(p=>[p.x,p.y,25,25])
 $('pins').innerHTML=placed.map(({x,y,px,py},i)=>{
  const n=pts[i],pos=game.sorted.indexOf(game.order[i])
  const right=q?q.solved&&i===q.answer:pos>=0
  const miss=q?q.misses.has(i):game.correction===game.order[i]
  const inactive=q?q.solved||miss:right
  const title=q?.kind==='site'&&!right?'Site '+letters[i]:n.name
  if(x!==px||y!==py)lines+='<path d="M'+px+' '+py+'L'+x+' '+y+'" stroke="#fbe4ac"/><circle cx="'+px+'" cy="'+py+'" r="3" fill="#fbe4ac"/>'
  const caption=right?placeLabel(blocked,x,y,n.name,25,w<520?11:12):''
  return btn('choose',null,letters[i]+' · '+title,'cluePin'+(right?' correct':miss?' miss':q?.solved?' faded':''),
   (right&&q?ico('Check'):right?pos+1:letters[i])+(caption?'<span class="tag" '+caption+'>'+esc(n.name)+'</span>':''),
   'style="left:'+x+'px;top:'+y+'px" data-id="'+i+'" '+(inactive?'disabled':''))
 }).join('')
 if(game.sorted.length>1){
  const route=game.sorted.map(a=>project(a.node.x,a.node.z).join(',')).join(' ')
  lines+='<polyline class="caseLine" fill="none" points="'+route+'" stroke="#85efe6" stroke-width="2" stroke-dasharray="5 5"/>'
 }
 $('lines').innerHTML=lines
 return blocked
}
function renderCaseMap(){
 const blocked=casePins()
 // Different periods can share the board. Use relief, not anachronistic
 // borders or the discovery fog that could give the answer away.
 drawMap({ctx,w,h,pad,cam,opts:{...options,routes:false,borders:false},projection:project,
  year:0,clear:true,blocked,features:[],routes:[]})
}

function showModal(title,body,eyebrow='Humanity to Singularity'){
 $('sheet').innerHTML='<div class="spread">'+tag(eyebrow)+btn('dismiss','X','Close')+'</div><h2>'+title+'</h2>'+body
 if(!$('modal').open)$('modal').showModal()
 $('modal').scrollTop=0
}
function toggle(key,name,sub=''){
 return '<label class="option"><span>'+name+(sub?'<small>'+sub+'</small>':'')+'</span><input type="checkbox" data-pref="'+key+'" '+(options[key]?'checked':'')+'></label>'
}
function settings(){
 showModal('Settings',orientationButton()+toggle('music','Ambient music','Dusk · Piano, strings and oud')+'<label class="option">Volume<input id="volume" type="range" min="0" max="80" value="'+options.volume+'"></label>'+toggle('motion','Animation','Site highlights, discoveries and moving trade routes')+toggle('archive','Local records','Reveal battles, people and inventions as you zoom.')+'<div class="section">'+tag('On this device')+'<p>'+known.size+' discoveries · '+done.size+' chains completed · '+solved.size+' investigations completed</p><div class="actions">'+btn('help','CircleHelp','How to play','secondary','Help')+btn('reset','RotateCcw','Reset chronicle','secondary','Reset progress')+'</div></div>')
}
function layers(){
 const y=snapshot()
 showModal('Map layers',toggle('borders','Territories',step===0?'Approximate river settlement zones':y?'Snapshot from '+fmt(y)+' · Approximate cultural and political areas':'No snapshot in this period')+toggle('routes','Trade and migration','Blue for exchange, coral for displacement.')+toggle('names','Place names')+toggle('grid','Coordinate grid')+toggle('archive','Local records','Zoom in to reveal nearby events.')+'<p>Coastlines and relief use modern geography. A mapped area can represent a culture, kingdom or colonial claim.</p>'+btn('world','Globe2','Show the whole world','secondary full','View whole world'))
}
// Fullscreen and locked orientation depend on browser support and user activation.
const phone=()=>navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<=600
const promptRotation=$('rotatePrompt')
let triedLock=false
function checkRotation(){
 promptRotation.hidden=!db||!options.toured||!phone()||options.portrait||innerWidth>=innerHeight||$('modal').open
}
async function orientation(portrait){
 if(!phone())return
 triedLock=true
 options.portrait=portrait;persist()
 checkRotation()
 try{
  if(portrait){
   screen.orientation?.unlock?.()
   if(document.fullscreenElement)await document.exitFullscreen()
   return
  }
  if(!document.fullscreenElement&&document.fullscreenEnabled)await document.documentElement.requestFullscreen({navigationUI:'hide'})
  if(!options.portrait)await screen.orientation.lock('landscape')
 }catch{
  $('rotateTip').textContent='Turn your phone sideways, or use portrait below.'
 }finally{checkRotation()}
}
document.addEventListener('fullscreenchange',checkRotation)
$('modal').addEventListener('close',checkRotation)
function orientationButton(){
 return phone()?btn('orientation',options.portrait?'Maximize2':'Minimize2','Change mobile orientation','secondary full',options.portrait?'Switch to landscape':'Allow portrait'):''
}
const topics=[
 ['Map','World map','Drag or pinch to move. Tap a site to investigate clues or read. Focus hides both bars until you tap their tabs.'],
 ['Network','Connections','Pick a related entry to follow it. Dashed lines show context, groups or participation.'],
 ['GitFork','Sandbox','Change an outcome and play ten turns to see what might follow. Scores are fictional.'],
 ['Hourglass','Chronicle & Free Explore','Discover a site to advance, or tap the timeline mode to jump to any year.'],
 ['BookMarked','Reading list','Save entries, resume a story and discover a new pick each day.'],
 ['Search','Search & tools','Search across eras. Use Layers to customize the map. The speaker stops music. Find Help in Settings.']
]
function topicCards(){return '<div class="topics">'+topics.map(([icon,title,text])=>'<div>'+ico(icon)+'<div><b>'+title+'</b><small>'+text+'</small></div></div>').join('')+'</div>'}
function welcome(){
 const mobile=phone()
 $('sheet').innerHTML='<div class="welcome"><div class="spread">'+tag('Humanity to Singularity')+btn('music','Volume2','Toggle music')+'</div><h2>Explore the atlas</h2>'+topicCards()+
  '<div class="actions">'+btn('begin',mobile?'Maximize2':'Compass','Start exploring','main',mobile?'Start in landscape':'Start exploring')+(mobile?btn('portrait','Minimize2','Use portrait','secondary','Use portrait'):'')+'</div></div>'
 $('modal').showModal()
 syncSound()
}
function begin(portrait){
 options.toured=true;options.portrait=portrait;persist();$('modal').close();$('sheet').replaceChildren()
 if(phone())orientation(portrait)
}
$('modal').addEventListener('cancel',e=>{if(!options.toured){e.preventDefault();begin(false)}})
function help(){
 showModal('How to explore',topicCards()+
 '<h3>Focus on the map</h3><p>Press F or tap Focus to hide the bars. Tap the date for tools, the swords to find conflicts or Timeline to change periods. Tap the map to tuck the bars away. Exit focus restores the full view.</p>'+
 '<h3>Investigate a site</h3><p>Find its location, match two clues and put the three records in order. Tap a letter on the map or its matching button. Use Hint for help. A time comparison only places records in time. Your answers never unlock future periods.</p>'+
 '<h3>Read a map</h3><p>The date counts discoveries in the current period. Tap the count to see every guided site. The globe zooms out and the crosshair resets the view. Layers controls borders, place names, grid, trade routes and local records. Zoom in to see more entries.</p>'+
 '<h3>Follow a connection</h3><p>Incoming entries point to your selection. Outgoing entries point away. Tap the center to read, use the side arrows or swipe a column to see more. Back retraces your steps. A lock marks a preview of a future entry.</p>'+
 '<p>Solid lines show a specific relationship such as trade or mentorship. A dashed line can mean shared context, a campaign, participation or nearby places. Neither establishes a sole cause.</p>'+legend()+
 '<p>All types includes dashed lines. Solid only hides them. Browse searches direct neighbors, two steps or the full network in either direction. Trace a chain is a quiz where each clue leads to another entry.</p>'+
 '<h3>Try a different outcome</h3><p>Pick a question and switch between the historical starting point and an imagined alternative. Raise diplomatic effort, rewind or advance a turn and compare the scores with the gold baseline. Nearby on a story card lists other records within 350 km.</p>'+
 '<h3>Your progress</h3><p>Search or use Free Explore to jump ahead. Return to Chronicle to continue where you left off. Your reading list, discoveries and challenges stay in this browser. Use Settings for volume, animation and display options.</p>'+
 btn('credits','BookOpen','Sources and coverage','secondary full','Sources and coverage'))
}
let saved=new Set(save.saved||[]),recent=save.recent||[]
function remember(id){
 recent=[id,...recent.filter(other=>other!==id)].slice(0,8)
}
function dailyPick(){
 const now=new Date(),day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000)
 return db.core[day*97%db.core.length]
}
function journal(){
 const pick=dailyPick()
 const group=(title,ids,empty='')=>'<div class="section">'+tag(title)+(ids.map(get).filter(Boolean).map(n=>row(n,'','result')).join('')||'<p>'+empty+'</p>')+'</div>'
 const discoveries=db.core.filter(seen).length
 showModal('Reading list','<div class="spread"><small>'+discoveries+' / '+db.core.length+' guided sites</small><small>'+done.size+' / '+paths.length+' chains</small></div><div class="meter"><b style="width:'+100*discoveries/db.core.length+'%"></b></div>'+
 '<div class="daily">'+tag('Today’s pick')+row(pick,'','result')+'<p>'+esc(pick.desc)+'</p></div>'+
 (recent.length?group('Continue reading',recent.slice(0,3),'Loading recent entries…'):'')+
 group('Saved',Array.from(saved).reverse(),loading&&saved.size?'Loading saved entries…':'Tap the bookmark on an entry to save it here.')+
 btn('trace','Route','Trace a chain','secondary full','Trace a chain'),'Your atlas')
}
function saveButton(){
 return btn('bookmark',saved.has(focus)?'Check':'BookMarked',saved.has(focus)?'Remove from reading list':'Save to reading list','square bookmark','','aria-pressed="'+saved.has(focus)+'"')
}
const legend=()=>'<div class="legend">'+[['g','Ideas and influence'],['r','Conflict'],['b','Trade and diplomacy'],['d','Consequences'],['h','Context · dashed']].map(([k,t])=>'<span style="--c:'+colors[k]+'">'+t+'</span>').join('')+'</div>'
function credits(){
 showModal('Sources & coverage','<p>'+db.nodes.size.toLocaleString('en')+' entries including '+db.core.length+' guided sites. The index combines different sources. Coverage varies by language, region and period. Names and dates can conflict, and entries can overlap.</p><p>Solid threads describe selected relationships, not proof of a single cause. Dashed threads give context, participation or group membership. Nearby entries show proximity only. Some ancient dates are traditional.</p>'+Object.values(sources).map(([t,url])=>'<div class="credit">'+external(url,t)+'</div>').join('')+'<div class="credit">'+external('https://www.naturalearthdata.com','Natural Earth · Relief and water')+'</div><div class="credit">'+external('https://github.com/parvgotnerfed-dev/humanity-to-singularity/blob/main/SOURCES.md','Attribution, methods and reading list')+'</div>')
}
function timeline(){
 showModal('Navigate time','<div class="actions">'+btn('chron','Compass','Return to Chronicle',free?'secondary':'main','Chronicle')+btn('free','Globe2','Free Explore',free?'main':'secondary','Free Explore')+'</div><p>'+(free?'Every date is accessible. Your chronicle is saved.':'Discover a site each period to progress, or switch to Free Explore for unrestricted access.')+'</p><form id="yearform"><label>Jump to year</label><div class="row"><input type="number" required min="1" max="3300" id="jumpyear" value="'+Math.abs(year())+'"><select id="bc" aria-label="Era"><option '+(year()<0?'selected':'')+'>BCE</option><option '+(year()>0?'selected':'')+'>CE</option></select><button class="main" type="submit">Go</button></div><small>Jumping to a specific year opens Free Explore.</small></form><div class="options">'+db.years.map((y,i)=>'<button data-do="jump" data-id="'+i+'" class="'+(step===i?'chosen':'')+'" '+(!free&&i>frontier?'disabled':'')+'>'+fmt(y)+'</button>').join('')+'</div>')
}
let finderPage=0
const normalize=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const aliases={ww2:'ww2 wwii world war ii world war 2 ww ii',ww1:'ww1 wwi world war i world war 1 ww i',Q2355467:'british raj india',rebellion:'british raj india'}
const searchText=n=>n.search??=normalize(n.name+' '+n.place+' '+fmt(n.y)+' '+(aliases[n.id]||''))
function find(title='Search history',lst=null,kind='all'){
 query='';category=kind;centerList=lst;finderPage=0
 showModal(esc(title),'<div class="searchbar">'+ico('Search')+'<input id="query" placeholder="Search a person, place or event" aria-label="Search entries" autocomplete="off"></div><div class="spread"><span id="found"></span><select id="filter" aria-label="Category"><option value="all">All types</option>'+Object.entries(types).map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join('')+'</select></div><div id="results"></div>',lst?'Local index':'World index')
 $('filter').value=category
 results()
 if(!lst&&w>700)$('query').focus()
}
let queryFrame
function queueResults(){
 cancelAnimationFrame(queryFrame)
 queryFrame=requestAnimationFrame(results)
}
function results(){
 if(!$('results')||!$('modal').open)return
 const key=normalize(query.trim()),needles=key.split(/\s+/)
 const source=centerList||items
 let res=source
 if(key){
  // Integer ranks keep search linear and preserve source order within ties.
  const bins=Array.from({length:16},()=>[])
  for(const n of source){
   if(category!=='all'&&n.k!==category)continue
   const haystack=searchText(n)
   if(!needles.every(q=>haystack.includes(q)))continue
   const name=n.lower??=normalize(n.name)
   const rank=(name===key?8:0)+(n.core?4:0)+(name.startsWith(key)?2:0)+(aliases[n.id]?.includes(key)?1:0)
   bins[15-rank].push(n)
  }
  res=bins.flat()
 }else if(category!=='all')res=source.filter(n=>n.k===category)
 const count=res.length,chunk=32
 $('found').textContent=count.toLocaleString('en')+' entries'+(loading?' · Indexing…':'')
 $('results').innerHTML=(count?res.slice(finderPage*chunk,chunk*(finderPage+1)).map(n=>row(n,'','result')).join(''):'<p>No matches. Try another spelling or expand the filter.</p>')+(finderPage?btn('earlier',null,'Previous results','secondary full','Previous results'):'')+(count>chunk*(finderPage+1)?btn('more',null,'Show more results','secondary full','Show more'):'')
}
const paths=[
 ['From tablets to algebra','uruk script amarna collapse phoen greek socrates plato aristotle alex Q179670 hellen euclid algebra','Storehouses|Accounting|Clay diplomacy|Palace networks fail|Sailors of the Levant|Alphabet adapted|Athenian teacher|The Academy|Tutor of a prince|King of Macedon|Persian defeat|Successor courts|Geometry|Equations in Baghdad'],
 ['Student to emperor','socrates plato aristotle alex caesar napoleon','The Athenian questioner|Author of the Republic|Tutor from Stagira|Conqueror of Persia|Crossed the Rubicon|French First Consul'],
 ['Maya rivalries','maya mayaCities tikal entrada calak tikalRise mayaShift chichen','Early villages|Monumental platforms|A royal court|Outside intervention|Defeat by Kaanul|Royal recovery|Southern cities decline|A northern center'],
 ['From Kalinga to the edicts','maurya ashoka kalinga edicts','An empire in India|Chandragupta’s grandson|A bloody conquest|Pillars and royal remorse'],
 ['Empires and the Middle East','alex Q179670 hellen Q160387 empire constantine Q160077 ottomanWar mudros mandates iraqIran gulf invasion isis','Macedon|Darius retreats|Successor dynasties|Naval defeat of Cleopatra|Augustus|New imperial capital|Ottoman siege|Black Sea attacks|Ottoman armistice|Postwar mandates|War between Iran and Iraq|Kuwait invaded|Overthrow of Saddam Hussein|Fall of Mosul'],
 ['Across the Nile','egypt old middle hyksos new Q203729 kadesh','Narmer|Pyramid age|Theban reunification|Rivals in the Delta|Ahmose|Battle in Syria|A peace agreement'],
 ['A race into space','ww2 cold sputnik moon','Global war|Rival blocs|First artificial satellite|First lunar landing']
]
function traceMenu(){
 showModal('Trace a chain','<p>Follow clues across connected events. A chain can include context as well as cause and effect.</p>'+paths.map(([t,ids],i)=>btn('challenge',done.has(i)?'Check':'Route',t,'challenge',esc(t)+'<small>'+ids.split(' ').length+' sites</small>','data-id="'+i+'"')).join(''))
}
function challenge(i,pos=0,wrong=false){
 const [title,ids,hints]=paths[i],chain=ids.split(' '),n=get(chain[pos]),target=get(chain[pos+1])
 trace={i,pos,next:target?.id}
 if(!target){
  done.add(i);persist();showModal('Chain traced',tag(title)+'<p>'+chain.map(id=>esc(get(id).name)).join(' → ')+'</p><div class="actions">'+btn('trace','Route','More challenges','secondary','More chains')+btn('traceView','Network','Open connections','main','Open connections','data-id="'+n.id+'"')+'</div>');return
 }
 let edge=db.outgoing.get(n.id).find(e=>e.to===target.id)
 let pool=db.core.filter(a=>!chain.includes(a.id)&&a.y>=n.y).sort((a,b)=>Math.abs(target.y-a.y)-Math.abs(target.y-b.y))
 let choices=[...pool.slice(0,2),target].sort((a,b)=>a.name.localeCompare(b.name))
 showModal(esc(title),'<div class="meter"><b style="width:'+100*(pos+1)/chain.length+'%"></b></div><h3>'+esc(n.name)+' · '+fmt(n.y)+'</h3><p>'+esc(n.desc)+'</p>'+tag(threads[edge.kind]+' → '+hints.split('|')[pos+1])+choices.map(a=>row(a,'','answer')).join('')+(wrong?'<p class="wrong">That branch does not fit the clue. Try another link.</p>':''),'Trace the chain · '+(pos+1)+' / '+chain.length)
}
function showSim(){
 const s=scenarios[scene],p=get(s.id),r=simulate(s,alternate,turns,aid),base=simulate(s,false,turns,aid)
 const meter=(label,a,b)=>'<div class="measure"><div class="spread">'+esc(label)+'<b>'+a+' / 100</b></div><div class="meter"><b style="width:'+a+'%"></b><i style="left:'+b+'%"></i></div></div>'
 const pick=scenarios.map((a,i)=>'<option '+(scene===i?'selected':'')+' value="'+i+'">'+esc(a.title||get(a.id).name)+'</option>').join('')
 const choices=[s.real,s.other].map((a,i)=>btn('alt',alternate===!!i?'Check':'GitFork',a,alternate===!!i?'chosen':'',esc(a),'aria-pressed="'+(alternate===!!i)+'" data-id="'+i+'"')).join('')
 const scores=s.leaders.map((label,i)=>'<span>'+esc(label)+'<b>'+r.land.filter(v=>v===i).length+' / 5</b></span>').join('')
 const when=fmt(p.y+turns*s.step)
 const changes=r.log.at(-1)?.[0]-(r.log.at(-2)?.[0]??simulate(s,alternate,0,aid).land.filter(v=>!v).length)
 const summary=turns===0?'Choose a path, then advance a turn.':esc(s.sites[(turns-1)%5])+(changes?' shifts to '+esc(s.leaders[0])+'.':' stays with '+esc(s.leaders[r.land[(turns-1)%5]])+'.')
 $('sim').innerHTML=tag('What if · '+fmt(p.y))+'<select id="scene" aria-label="Turning point">'+pick+'</select>'+
  (s.question?'<h3>'+esc(s.question)+'</h3>':'')+'<p>'+esc(s.facts)+'</p><div class="variants">'+choices+'</div>'+
  '<div class="branch">'+tag((alternate?'Alternate path':'Baseline model')+' · '+when)+'<p>'+(r.story?esc(r.story):summary)+'</p>'+(r.story?'<small>'+summary+'</small>':'')+'</div>'+
  '<div class="two">'+scores+'</div><label class="option">Diplomatic effort <input id="aid" type="range" min="0" max="100" step="5" value="'+aid+'"></label>'+
  '<small>Supports '+esc(s.leaders[0])+'. Gold marks show the baseline.</small>'+
  meter(s.innovation,r.tech,base.tech)+meter('Tension',r.tension,base.tension)+
  '<p><strong>Simulated conflicts</strong><br>'+esc(r.wars.join(' · ')||'No new fronts')+'</p><button class="more" data-do="model">How the model works '+ico('CircleHelp')+'</button>'
 $('time').innerHTML='<div class="tempo">'+btn('simReset','RotateCcw','Reset scenario','back')+'<span class="mode">'+when+'<small> Turn '+turns+' / 10</small></span></div><input id="turn" type="range" aria-label="Simulation turn" min="0" max="10" value="'+turns+'">'+btn('simNext','ChevronsRight',turns===10?'Restart simulation':'Next turn','main',turns===10?'Restart':'Next turn')
}
let wheelTimer=0
function zoom(f,x=w/2,y=h/2,wheel=false){
 if(view==='web')return
 const a=cam,old=a.z
 a.z=clamp(old*f,game?Math.min(old,minZoom()):minZoom(),180)
 a.x+=(x-w/2)*(1/old-1/a.z)
 a.y+=(y-h/2)*(1/old-1/a.z)*(-1/1.12)
 bound()
 if(!wheel){draw();return}
 clearTimeout(wheelTimer)
 wheelTimer=setTimeout(()=>{wheelTimer=0;if(!drag)draw()},95)
 previewMap()
}
function bound(){
 if(view!=='web'){cam.x=clamp(cam.x,-174,174);cam.y=clamp(cam.y,-69,79)}
}
function openWeb(n,show=false){
 $('toast').hidden=true
 trail=[];setView('web');focus=n?.id||current()[0]?.id||db.core.filter(a=>a.y<=year()).at(-1).id;card=show;mode='both';filter='all';resetGraph();chrome();render()
}
function gotoMap(n){
 if(!available(n)){goFree(n.y);toast('Free Explore · Chronicle progress preserved')}
 setView('map');inspect(n.id)
}
function openSim(id=scene){
 $('toast').hidden=true;scene=+id;setView('sim');card=false;focus=null;fitSim();chrome();$('sim').scrollTop=0;render()
}
function closeCard(){
 card=false
 if(view==='map'){if(step===0)fit();else if(focus){let n=get(focus);cam.x=n.x;cam.y=n.z}focus=null}
 chrome();draw()
}
let pendingSound=false
function syncSound(){
 for(const b of document.querySelectorAll('[data-do=music]')){
  const on=options.music&&!pendingSound
  b.innerHTML=ico(on?'Volume2':'VolumeX')
  b.setAttribute('aria-pressed',String(on))
  b.title=on?'Stop music':'Play music';b.setAttribute('aria-label',b.title)
 }
}
function playSound(){
 if(!options.music)return
 music.volume=options.volume/100
 music.play().then(()=>{pendingSound=false;syncSound()}).catch(()=>{
  if(options.music){pendingSound=true;syncSound()}
 })
}
function prefMusic(on){
 clearTimeout(rest);options.music=on;pendingSound=false
 if(on)playSound()
 else music.pause()
 syncSound();persist()
}
function activate(e){
 if(!db)return
 if(pendingSound&&!e.target.closest('[data-do=music],[data-pref=music]'))playSound()
 if(options.toured&&!triedLock&&phone()&&!options.portrait&&!e.target.closest('#rotatePrompt,[data-do=orientation]'))orientation(false)
}
document.addEventListener('click',activate,true)
document.addEventListener('keydown',activate,true)
// Vary the order, pace and gaps of later movements, with a fade on both ends.
let segments=[[0,30],[27,54],[54,76],[76,107.5]],queue=[],part=null,rest
function nextMovement(){
 if(!options.music)return
 if(!queue.length){
  let last=part
  queue=[0,1,2,3].map(i=>[Math.random(),i]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])
  if(queue[0]===last||part===null&&queue[0]===0)queue.reverse()
 }
 part=queue.shift();music.currentTime=segments[part][0];music.volume=0;music.playbackRate=.945+Math.random()*.11
 rest=setTimeout(()=>{if(options.music)playSound()},1800+Math.random()*3700)
}
music.onended=nextMovement
music.ontimeupdate=()=>{
 if(part===null||music.paused)return
 let [start,end]=segments[part]
 music.volume=options.volume/100*clamp(Math.min(music.currentTime-start,end-music.currentTime)/2.8,0,1)
 if(music.currentTime>=end){music.pause();nextMovement()}
}
function act(action,id){
 const modal=$('modal')
 if(game)return caseAction(action,id)
 if(action==='edge'){setEdge(edge===id?'':id);return}
 if(edge&&!['prev','next','jump','period','timeline','free','chron','settings','music','layers','plus','minus','fit','world','help'].includes(action))setEdge('')
 switch(action){
  case 'conflicts':find('Find a conflict',null,'w');return
  case 'focus':toggleFocus();return
  case 'expand':expanded=focus;showCard();$('card').scrollTop=0;draw();return
  case 'investigate':startCase();return
  case 'begin':begin(false);return
  case 'landscape':orientation(false);return
  case 'portrait':begin(true);return
  case 'orientation':modal.close();orientation(!options.portrait);return
  case 'journal':journal();return
  case 'bookmark':{
   if(saved.has(focus))saved.delete(focus);else saved.add(focus)
   $('card').querySelector('.bookmark').outerHTML=saveButton()
   persist();return
  }
  case 'dismiss':modal.close();return
  case 'layers':layers();return
  case 'settings':settings();return
  case 'help':help();return
  case 'credits':credits();return
  case 'music':prefMusic(!options.music||pendingSound);return
  case 'search':find();return
  case 'read':inspect(focus,true);return
  case 'rewind':{const prev=trail.pop();if(prev)follow(prev.id,prev);return}
  case 'follow':follow(id);return
  case 'rail':pageRail(...id.split(',').map(Number));return
  case 'browse':browse();return
  case 'indexPage':connectionResults(+id);return
  case 'trace':traceMenu();return
  case 'challenge':challenge(+id);return
  case 'answer':challenge(trace.i,trace.pos+(id===trace.next?1:0),id!==trace.next);return
  case 'period':find(fmt(year())+' · Period sites',current().length?current():db.core.filter(n=>n.y<=year()).slice(-10));return
  case 'cluster':find('Sites in this area',groups[+id].slice().sort(byTime));return
  case 'links':{
   let ins=['Incoming connections','Background'].includes(id)
   find(id,linksFor(get(focus))[id].map(e=>get(ins?e.from:e.to)));return
  }
  case 'near':find('Within 350 km · All eras',db.local(get(focus),12).filter(a=>{
   let n=get(focus);return Math.hypot((a.x-n.x)*Math.cos(n.z*Math.PI/180),a.z-n.z)*111<=350
  }).sort(byTime));return
  case 'earlier':case 'more':finderPage+=action==='more'?1:-1;results();$('modal').scrollTop=0;return
  case 'timeline':timeline();return
  case 'model':showModal('Simulation rules','<p>The first outcome sets initial access, tension and knowledge. Each turn tests one of five strategic zones in sequence. The two colors indicate which side holds each zone.</p><p>Access, support from the preceding zone and diplomacy help open a zone. Tension raises resistance. A restricted zone above 61 tension generates a possible conflict.</p><p>Knowledge spreads faster through open zones. The gold tick is the baseline simulation with the same diplomatic effort. Both branches are illustrative, including zone outlines and war names.</p>','Sandbox · Game units');return
  case 'reset':showModal('Reset your chronicle?','<p>This clears discoveries, recent entries and completed challenges. Your bookmarks stay saved.</p>'+btn('confirmReset','RotateCcw','Clear progress','secondary full','Clear progress'));return
 }
 if(modal.open)modal.close()
 switch(action){
  case 'confirmReset':known.clear();done.clear();solved.clear();recent=[];step=frontier=0;save.chronStep=0;free=false;exact=null;home();break
  case 'home':case 'map':if(view==='web'&&focus&&available(get(focus)))gotoMap(get(focus));else home();break
  case 'backmap':gotoMap(get(focus));break
  case 'web':if(view!=='web'||card)openWeb(get(focus));break
  case 'sim':openSim();break
  case 'what':turns=0;aid=50;alternate=true;openSim(id);break
  case 'indexFocus':openIndexed(id);break
  case 'node':if(view==='web'&&id!==focus){follow(id);break}if(view==='map'&&!available(get(id))){openWeb(get(id),true);break}inspect(id);break
  case 'result':if(!available(get(id)))goFree(get(id).y);gotoMap(get(id));break
  case 'traceView':depth=1000;openWeb(get(id));browse();break
  case 'jump':move(+id);break
  case 'free':goFree();home();break
  case 'chron':returnChronicle();break
  case 'world':card=false;focus=null;cam={x:6,y:11,z:minZoom()};chrome();draw();break
  case 'prev':move(step-1);break
  case 'next':move(step+1);break
  case 'close':closeCard();break
  case 'fit':if(view==='sim')fitSim();else if(view==='web')resetGraph();else if(card)center(get(focus));else fit();draw();break
  case 'plus':zoom(1.45);return
  case 'minus':zoom(1/1.45);return
  case 'context':filter=filter==='all'?'causal':'all';resetGraph();chrome();render();break
  case 'alt':alternate=!!+id;showSim();draw();break
  case 'simNext':turns=(turns+1)%11;showSim();draw();break
  case 'simReset':turns=0;aid=50;showSim();draw();break
 }
 persist()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]')
 if(b)act(b.dataset.do,b.dataset.id)
 else if(e.target===$('modal')){if(!options.toured)begin(false);else $('modal').close()}
})
document.addEventListener('submit',e=>{
 if(e.target.id!=='yearform')return
 e.preventDefault();let y=Number($('jumpyear').value)*($('bc').value==='BCE'?-1:1)
 if(!Number.isInteger(y)||y>2026||y< -3300||!y){$('jumpyear').setCustomValidity('Choose 3300 BCE to 2026 CE');$('jumpyear').reportValidity();return}
 goFree(y);$('modal').close();home();persist()
})
document.addEventListener('input',e=>{
 let a=e.target
 if(a.id==='connectionsQuery')connectionResults()
 if(a.id==='query'){query=a.value;finderPage=0;queueResults()}
 if(a.id==='bc')$('jumpyear').setCustomValidity('')
 if(a.id==='jumpyear')a.setCustomValidity('')
 if(a.id==='volume'){options.volume=+a.value;music.volume=options.volume/100;persist()}
 if(a.id==='scrub'){let i=+a.value;a.setAttribute('aria-valuetext',fmt(db.years[i]));$('time').querySelector('.handle').style.left=100*i/last()+'%';toast(fmt(db.years[i])+(!free&&i>frontier?' · Locked':''))}
 if(a.id==='turn'){turns=+a.value;$('time').querySelector('.mode').innerHTML=fmt(get(scenarios[scene].id).y+turns*scenarios[scene].step)+'<small> Turn '+turns+' / 10</small>';draw()}
})
document.addEventListener('change',e=>{
 let a=e.target,k=a.dataset.pref
 if(k){options[k]=a.checked;if(k==='music'){clearTimeout(rest);prefMusic(a.checked)}persist();chrome();draw();return}
 if(a.id==='filter'){category=a.value;finderPage=0;results()}
 if(a.id==='depth'||a.id==='direction'){depth=+$('depth').value;mode=$('direction').value;buildIndex()}
 if(a.id==='scrub'){if(!free&&+a.value>frontier+Number(cleared(frontier))){toast('Locked period · Use Free Explore to jump ahead.');chrome()}else move(+a.value)}
 if(a.id==='scene'){turns=0;aid=50;alternate=true;openSim(a.value)}
 if(a.id==='turn'||a.id==='aid'){if(a.id==='aid')aid=+a.value;showSim();draw()}
})
const pointers=new Map()
let drag=null,previewFrame=0,ignoreTap=false
function pinch(){
 const [a,b]=pointers.values()
 return {gap:Math.hypot(b[0]-a[0],b[1]-a[1]),x:(b[0]+a[0])/2,y:(b[1]+a[1])/2}
}
// Move a padded, already painted surface between full redraws. Settle once
// on release for crisp labels, fresh clusters and accurate territory hits.
function previewMap(){
 if(previewFrame)return
 previewFrame=requestAnimationFrame(()=>{
  previewFrame=0
  if((!drag&&!wheelTimer)||view==='web'||!painted)return
  const scale=cam.z/painted.z,x=(painted.x-cam.x)*cam.z,y=(cam.y-painted.y)*cam.z*1.12
  if(Math.abs(x)>pad*scale+(scale-1)*w/2||Math.abs(y)>pad*scale+(scale-1)*h/2||scale>1.45){render();return}
  surface.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')'
 })
}
document.addEventListener('pointerdown',()=>{if(!pointers.size)ignoreTap=false},true)
stage.addEventListener('click',e=>{
 if(ignoreTap&&e.detail){e.preventDefault();e.stopPropagation();ignoreTap=false}
},true)
stage.onpointerdown=e=>{
 if(!db||e.button!==0||pointers.size>=2||e.target.closest('aside,#controls,#epoch,select,.railhead,.rewind,#edges'))return
 const wasOpen=!!edge
 if(edge)setEdge('')
 const button=e.target.closest('button')
 if(button&&!button.matches('.pin,.relativeNode,.centralNode,.cluePin'))return
 // A mouse can leave a pin between moves. Preserve native taps by
 // capturing on the pin until the movement threshold is crossed.
 const target=button||stage
 target.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,[e.clientX,e.clientY])
 drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,button,wasOpen,moved:pointers.size>1,side:button?.dataset.side}
 if(pointers.size>1){drag.pinch=pinch();ignoreTap=true}
}
stage.onpointermove=e=>{
 if(!pointers.has(e.pointerId)||!drag)return
 pointers.set(e.pointerId,[e.clientX,e.clientY])
 if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5)return
 if(!stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId)
 drag.moved=ignoreTap=true
 if(view==='web')return
 stage.classList.add('dragging')
 if(pointers.size>1){
  const p=pinch(),q=drag.pinch,r=stage.getBoundingClientRect(),z=cam.z
  if(q.gap>1)cam.z=clamp(z*p.gap/q.gap,game?Math.min(z,minZoom()):minZoom(),180)
  cam.x+=(q.x-r.left-w/2)/z-(p.x-r.left-w/2)/cam.z
  cam.y-=((q.y-r.top-h/2)/z-(p.y-r.top-h/2)/cam.z)/1.12
  drag.pinch=p
 }else{
  cam.x-=(e.clientX-drag.x)/cam.z;cam.y+=(e.clientY-drag.y)/(cam.z*1.12)
  drag.x=e.clientX;drag.y=e.clientY
 }
 bound();previewMap()
}
stage.onpointerup=stage.onpointercancel=e=>{
 if(!drag||!pointers.delete(e.pointerId))return
 if(pointers.size){[drag.x,drag.y]=[...pointers.values()][0];return}
 stage.classList.remove('dragging')
 const g=drag;drag=null
 if(g.moved){
  if(view!=='web'){draw();return}
  if(e.type==='pointercancel'||g.pinch||card)return
  const dx=e.clientX-g.startX,dy=e.clientY-g.startY,d=Math.abs(dx)>Math.abs(dy)?dx:dy
  const i=g.side!=null?+g.side:Number(slots(w,stage.clientHeight).vertical?g.startY-stage.getBoundingClientRect().top>stage.clientHeight/2:g.startX>w/2)
  if(Math.abs(d)>24)pageRail(i,d<0?1:-1)
  return
 }
 if(g.button||g.wasOpen||game||e.type!=='pointerup')return
 if(card){closeCard();return}
 if(view==='map'){
  if(wheelTimer)render()
  const r=stage.getBoundingClientRect(),x=e.clientX-r.left+pad,y=e.clientY-r.top+pad
  const f=features.findLast(([path])=>ctx.isPointInPath(path,x*dpr,y*dpr,'evenodd'))
  if(f)inspect(f[1])
 }
}
stage.addEventListener('wheel',e=>{
 if(view==='web'||e.target.closest('aside,select'))return
 e.preventDefault();let r=stage.getBoundingClientRect();zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0025),e.clientX-r.left,e.clientY-r.top,true)
},{passive:false})
document.addEventListener('keydown',e=>{
 if(!db||$('modal').open||!promptRotation.hidden||/INPUT|SELECT/.test(e.target.tagName)||e.ctrlKey||e.metaKey)return
 if(game){
  if(e.key==='Escape'){e.preventDefault();caseAction('caseExit')}
  else if(/^[abc123]$/i.test(e.key)){e.preventDefault();caseAction('choose','abc123'.indexOf(e.key.toLowerCase())%3)}
  return
 }
 if(view==='map'&&e.key.toLowerCase()==='f'&&!e.repeat){e.preventDefault();toggleFocus();return}
 if(e.key==='Escape'&&edge){e.preventDefault();setEdge('');return}
 if(view==='web'&&e.key.startsWith('Arrow')){
  e.preventDefault()
  pageRail(e.key==='ArrowUp'||e.key==='ArrowDown'?0:1,['ArrowLeft','ArrowUp'].includes(e.key)?-1:1);return
 }
 let k={ArrowRight:view==='sim'?'simNext':'next',ArrowLeft:view==='sim'?null:'prev','+':'plus','=':'plus','-':'minus','/':'search',Escape:card?'close':focused()?'focus':'home'}[e.key]
 if(k){e.preventDefault();act(k)}
})
window.addEventListener('resize',resize)
const yieldToInput=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0))
async function data(name){
 const r=await fetch('./data/'+name+'.json.gz');if(!r.ok)throw Error(name)
 const b=await r.arrayBuffer()
 const decoded=new Uint8Array(b)[0]===31?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))):new Response(b)
 if(name!=='territories')return decoded.json()
 // The packer writes a flat object keyed by year. Decode one snapshot at
 // a time, yielding between batches instead of blocking on all 49 maps.
 const text=await decoded.text(),lands={}
 const keys=[...text.matchAll(/(?:^\{|,)"(-?\d+)":\[/g)]
 if(!keys.length)return JSON.parse(text)
 let start=performance.now()
 for(const [i,key] of keys.entries()){
  const left=key.index+key[0].length-1,right=keys[i+1]?.index??text.lastIndexOf('}')
  lands[key[1]]=JSON.parse(text.slice(left,right))
  if(performance.now()-start>6){await yieldToInput();start=performance.now()}
 }
 return lands
}
async function indexArchive(tables){
 let start=performance.now()
 for(const _ of db.archiveSteps(...tables)){
  if(performance.now()-start>6){await yieldToInput();start=performance.now()}
 }
 const entries=[...db.nodes.values()]
 for(let i=0;i<entries.length;i++){
  const n=entries[i]
  searchText(n);n.lower=normalize(n.name)
  if(i%500===0&&performance.now()-start>6){await yieldToInput();start=performance.now()}
 }
 return entries
}
async function boot(){
 loadImages(draw)
 const str=await (await fetch('./data/chronicle.txt')).text();db=build(parseChronicle(str));items=[...db.core]
 if(free)step=save.viewStep??step
 layout();resize();document.fonts.ready.then(draw)
 if(!options.toured)welcome()
 if(options.music)playSound()
 try{
  const [people,innov,early,battles,territory]=await Promise.all(['biographies','innovations','early','conflicts','territories'].map(data))
  items=await indexArchive([people,innov,early,battles,territory]);lands=territory;snapshots=Object.keys(lands).map(Number).sort((a,b)=>a-b)
  loading=false;archiveReady=true
  if($('modal').open&&$('results'))results()
  if($('modal').open&&$('sheet').querySelector('.daily'))journal()
  if(card&&!game)showCard();if(view==='web'){const old=pages;resetGraph();pages=old;graphTools();if($('modal').open&&$('connectionsList'))buildIndex()}draw()
 }catch(e){console.error(e);loading=false;toast('The extended index could not load. Reload to retry.')}
}
boot().catch(e=>{console.error(e);toast('Unable to load the chronicle. Please reload.')})
