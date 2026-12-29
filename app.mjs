import icons from './icons.mjs'
import {loadImages,rose,drawMap} from './cartography.mjs'
import {parseChronicle,build,era,types,fmt,serial,byTime,threads,colors,scenarios,simulate,traverse,distance} from './engine.mjs'
const $=id=>document.getElementById(id)
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ico=n=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">'+icons[n]+'</svg>'
const btn=(act,icon,title,cls='square',txt='',extra='')=>'<button class="'+cls+'" data-do="'+act+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" '+extra+'>'+(icon?ico(icon):'')+txt+'</button>'
const tag=(txt)=>'<div class="eyebrow">'+txt+'</div>'
let keys={c:'Landmark',t:'Flag',p:'User',w:'Swords',i:'Lightbulb',r:'Ship',b:'ScrollText',a:'Shield',f:'User'}
const tint={c:'#f4cc83',t:'#65e2d6',p:'#f1cb84',w:'#ff8b7a',i:'#f5d18d',r:'#8dc2ff',b:'#8dc2ff',f:'#ffa497',a:'#ff8b7a'}
const stage=$('stage'),canvas=$('terrain'),ctx=canvas.getContext('2d'),fog=document.createElement('canvas')
const storeKey='humanity.atlas.v1'
let save={}
try{save=JSON.parse(localStorage.getItem(storeKey))||{}}catch{}
let options={grid:true,borders:true,names:true,routes:true,motion:!matchMedia('(prefers-reduced-motion)').matches,volume:24,music:false,archive:true,...save.options}
const music=$('music')
let db,lands={},snapshots=[],archiveReady=false,loading=true,items=[],known=new Set(save.known||[]),done=new Set(save.done||[])
let frontier=save.frontier||0,step=save.step||0,free=!!save.free,exact=save.exact,view='map',focus=null,card=false,mode='both',depth=2,filter='all',graph,query='',category='all',centerList=null,trace=null
let cam={x:55,y:28,z:18},net={x:0,y:0,z:1},scene=0,alternate=true,turns=3,aid=50,features=[],w=0,h=0,dpr=1,queued=false,opened=false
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
 try{localStorage.setItem(storeKey,JSON.stringify({known:[...known],done:[...done],frontier,step:free?Math.min(frontier,save.chronStep??frontier):step,chronStep:free?save.chronStep:step,viewStep:step,free,exact,options}))}catch{}
}
let notice
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(notice);notice=setTimeout(()=>$('toast').hidden=true,3200)}
function goFree(y=year()){
 if(!free)save.chronStep=step
 free=true;step=db.bucket(y);exact=y
}
function returnChronicle(){free=false;exact=null;step=Math.min(frontier,save.chronStep??frontier);focus=null;home()}
function resize(){
 w=stage.clientWidth;h=stage.clientHeight;dpr=Math.min(devicePixelRatio||1,2)
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)
 if(!db)return
 if(view==='sim')fitSim();else if(view==='web')resetGraph();else if(card&&focus)center(get(focus));else if(!opened||step===0)fit()
 opened=true;chrome();render()
}
const project=(x,y)=>[(x-cam.x)*cam.z+w/2,(cam.y-y)*cam.z*1.12+h/2]
const atNet=(x,y)=>[(x-net.x)*net.z+w/2,(y-net.y)*net.z+h/2]
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const minZoom=()=>Math.min(w/356,h/153)
function fit(){
 let targets=current()
 if(year()===-3300){cam={x:w<700?59.2:55.9,y:w<700?33.2:28.7,z:Math.min(w/(w<700?49:69),h/26)};return}
 if(!targets.length)targets=[db.core.filter(n=>n.y<=year()).at(-1)]
 let xx=targets.map(n=>n.x),yy=targets.map(n=>n.z),lo=Math.min(...xx),hi=Math.max(...xx),bottom=Math.min(...yy),top=Math.max(...yy)
 cam={x:(lo+hi)/2,y:(bottom+top)/2+1,z:Math.min(29,(w-90)/(hi-lo+15),(h*.59)/(top-bottom+9))}
 cam.z=Math.max(minZoom(),cam.z)
}
function fitSim(){
 let s=scenarios[scene],xx=s.coords.map(p=>p[0]),yy=s.coords.map(p=>p[1])
 let box=w<760&&h>400?0:Math.min(368,w*.34)+36
 let z=Math.min(120,(w-box-115)/(Math.max(...xx)-Math.min(...xx)+3),(h*(!box?.30:.68))/(Math.max(...yy)-Math.min(...yy)+3))
 cam={x:(Math.max(...xx)+Math.min(...xx))/2-box/(2*z),y:(Math.max(...yy)+Math.min(...yy))/2-(!box?h*.24/z:0),z}
}
function center(n){
 cam.z=Math.max(cam.z,Math.min(36,w/25));cam.x=n.x+(card&&w>=760?Math.min(375,w*.36)*.52/cam.z:0);cam.y=n.z-(card&&w<760&&h>400?(h*.21)/cam.z:0)
}
function home(){view='map';card=false;focus=null;trace=null;fit();chrome();render()}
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
 if(view==='sim')view='map'
 if(view==='map'&&!(n.snaps?.includes(snapshot()))&&(n.y>year()||db.bucket(n.y)!==step||free&&n.y!==year())){
  step=db.bucket(n.y);exact=free?n.y:null
 }
 focus=n.id;card=true
 if(view==='web'){if(!preview||!graph?.levels.has(id))resetGraph();else net.x=(graph.pos.get(id)?.x||0)+(w>760?174/net.z:0)}
 else center(n)
 persist();chrome();render()
}
function draw(){
 if(queued)return
 queued=true;requestAnimationFrame(()=>{queued=false;render()})
}
function chrome(){
 document.body.className=view+(options.motion?'':' still')+(card?' details':'')
 $('nav').innerHTML=[['map','Map','World Map'],['web','Network','Causality Web'],['sim','GitFork','Sandbox']].map(([k,i,t])=>btn(k,i,t,k===view?'active':'',t,k===view?'aria-current="page"':'')).join('')
 $('tools').innerHTML=btn('search','Search','Search history')+btn('help','CircleHelp','How to play')+'<span class="vr"></span>'+btn('music',music.paused?'VolumeX':'Volume2','Toggle music')+btn('settings','Settings','Settings')
 $('rose').innerHTML=view==='map'&&!card?rose():''
 let y=year(),count=current().filter(seen).length
 $('epoch').innerHTML=view==='map'?'<div class="eyebrow">'+era(y)+'</div><h1>'+Math.abs(y)+' <small>'+(y<0?'BCE':'CE')+'</small></h1>'+btn('period','Compass','Explore this period','',free?'Explore this period':count+' / '+current().length+' sites discovered'):''
 $('guide').innerHTML=view==='map'&&!card&&!free?(step===0&&!count?ico('MousePointerClick')+'Select a glowing civilization to begin':!count?ico('Compass')+'Inspect a new site to advance':step===last()?ico('Check')+'Chronicle complete':ico('Unlock')+'Next period unlocked'):''
 $('controls').innerHTML='<div class="lefttools">'+(view==='map'?btn('layers','Layers','Map layers','pill','Layers '+ico('ChevronDown'))+btn('world','Globe2','Global view','boxwrap square pill'):view==='web'?btn('trace','Route','Trace the chain','pill','Trace a chain'):'')+'</div><div class="maptools"><div class="box">'+btn('fit','Crosshair','Recenter view')+'</div><div class="box">'+btn('plus','Plus','Zoom in')+btn('minus','Minus','Zoom out')+'</div></div>'
 $('graphbar').innerHTML=view==='web'?'<div class="row">'+btn('backmap','ArrowLeft','Back to map','pill','Map')+'<select id="depth" aria-label="Lineage depth">'+[[1,'Direct links'],[2,'Two steps'],[1000,'Entire lineage']].map(([v,t])=>'<option value="'+v+'" '+(depth===v?'selected':'')+'>'+t+'</option>').join('')+'</select><select aria-label="Time direction" id="direction">'+[['both','Both directions'],['past','Upstream'],['future','Downstream']].map(([v,t])=>'<option value="'+v+'" '+(mode===v?'selected':'')+'>'+t+'</option>').join('')+'</select>'+btn('context',filter==='all'?'Eye':'Filter','Toggle context links','pill',filter==='all'?'All links':'Causal only')+'</div><div id="webhint"></div>'+legend(): ''
 $('card').hidden=!card
 if(card)showCard()
 if(view==='sim'){showSim();return}
 $('sim').innerHTML=''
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
function mapPins(list){
 let opening=year()===-3300,html='',cells=new Map(),size=cam.z<8?60:cam.z<29?52:43
 let sorted=[...list].sort((a,b)=>(a.id===focus?-10:b.id===focus?10:0)||Number(b.core||0)-Number(a.core||0)||Number(seen(a))-Number(seen(b)))
 for(let n of sorted){
  let [x,y]=project(n.x,n.z)
  if(x<0||x>w||y<0||y>h)continue
  let k=n.id
  if(!(opening&&cam.z>5)){
   for(let [key,spot] of cells){
    if(Math.hypot(x-spot.x,y-spot.y)<size*.87){k=key;break}
   }
  }
  if(!cells.has(k))cells.set(k,{x,y,n,list:[]})
  cells.get(k).list.push(n)
 }
 groups=[]
 let used=[]
 for(let {x,y,n,list:group} of cells.values()){
  let isCore=n.core,hero=opening&&isCore&&cam.z>5,selected=n.id===focus,cluster=group.length>1&&!hero&&!selected
  let col=hero&&n.id==='harappa'?'#79eee0':!free&&seen(n)?'#7fe6de':tint[n.k]
  let label=hero||(!cluster&&(selected||isCore)&&x>70&&x<w-70&&y<h-40&&!used.some(t=>Math.abs(t.x-x)<145&&Math.abs(t.y-y)<67))
  if(label)used.push({x,y})
  let act='node',text=n.name,cls='pin '+(hero?'great':cluster?'cluster':!isCore?'tiny':!seen(n)&&label?'new':!label?'silent':'')
  let body=hero?art(n.id==='harappa')+'<b class="echo"></b><i class="gem a"></i><i class="gem b"></i><i class="gem c"></i><i class="gem d"></i>':cluster?group.length:ico(keys[n.k])
  let id=n.id
  if(cluster){id=groups.push(group)-1;act='cluster';text=group.length+' entries near '+n.name}
  if(label)body+='<span class="tag">'+esc(n.name)+(hero?'<small>'+(n.id==='uruk'?'Uruk':'Harappa')+'</small>':'')+'</span>'
  html+='<button data-do="'+act+'" data-id="'+esc(id)+'" aria-label="'+esc(text)+'" class="'+cls+(selected?' focus':'')+(!free&&seen(n)&&!cluster?' seen':'')+'" style="--c:'+col+';left:'+x+'px;top:'+y+'px">'+body+'</button>'
 }
 $('pins').innerHTML=html
}
let groups=[]
function render(){
 if(!db)return
 ctx.clearRect(0,0,w,h);features=[]
 if(view==='web'){renderGraph();return}
 let routes=[],now=current(),sim=view==='sim'?{scene:scenarios[scene],results:simulate(scenarios[scene],alternate,turns,aid)}:null
 let env={ctx,w,h,cam,opts:options,db,known:[...known].map(get),year:year(),lands:lands[snapshot()],projection:project,current:now,focus,sim,clear:free,fog,features,routes}
 drawMap(env)
 $('lines').innerHTML=routes.map(({route,col})=>'<polyline points="'+route.map(a=>project(...a).join(',')).join(' ')+'" fill="none" stroke="'+col+'" stroke-width="2.5" class="flow"/>').join('')
 if(sim){
  $('pins').innerHTML=sim.scene.coords.map(([a,b],i)=>{
   let [x,y]=project(a,b)
   let shift=0
   for(let j=0;j<i;j++){
    let [u,v]=project(...sim.scene.coords[j])
    if(Math.abs(u-x)<82&&Math.abs(v-y)<45)shift=x>=u?48:-48
   }
   return '<div class="spot" style="left:'+x+'px;top:'+y+'px;--shift:'+shift+'px;--c:'+(sim.results.land[i]?'#ff9e90':'#75f4e3')+'"><span>'+esc(sim.scene.sites[i])+'</span></div>'}).join('')
  return
 }
 let pts=now.slice()
 if(options.archive&&cam.z>=17&&year()!==-3300){
  let t=db.years[step-1]??-3301
  let minX=cam.x-w/(2*cam.z),maxX=cam.x+w/(2*cam.z),minY=cam.y-h/(2*cam.z),maxY=cam.y+h/(2*cam.z)
  for(let x=Math.floor(minX/5);x<=Math.floor(maxX/5);x++)for(let y=Math.floor(minY/5);y<=Math.floor(maxY/5);y++)
   for(let n of db.cells.get(x+':'+y)||[])if(!n.core&&n.y>t&&n.y<=year()&&n.k!=='f'&&n.k!=='a'&&n.k!=='c'&&(free||[...known].some(id=>{let p=get(id);return p&&Math.hypot(p.x-n.x,p.z-n.z)<12})))pts.push(n)
 }
 if(focus&&!pts.includes(get(focus)))pts.unshift(get(focus))
 if(focus&&view==='map'){
  let n=get(focus),p=project(n.x,n.z)
  let near=[...(db.incoming.get(focus)||[]),...(db.outgoing.get(focus)||[])].filter(e=>!['l','a','f'].includes(e.kind)).slice(0,14)
  let arcs=''
  for(let e of near){
   let other=get(e.to===focus?e.from:e.to)
   if(other.y>year()||(!free&&!seen(other)))continue
   const [x,y]=project(other.x,other.z)
   if(Math.hypot(x-p[0],y-p[1])<45||x<0||x>w||y<0||y>h)continue
   if(!pts.includes(other))pts.push(other)
   arcs+='<path d="M'+p.join(' ')+' Q'+((p[0]+x)/2)+' '+((p[1]+y)/2-32)+' '+x+' '+y+'" fill="none" stroke="'+colors[e.kind]+'" stroke-opacity=".85" stroke-dasharray="5 4" stroke-width="1.7"/>'
  }
  $('lines').innerHTML+=arcs
 }
 mapPins(pts)
}
function resetGraph(){
 let n=get(focus)||current()[0]||db.core.filter(a=>a.y<=year()).at(-1);focus=n.id
 graph=traverse(db,focus,depth,mode,filter)
 let columns=new Map(),pos=new Map()
 for(let [id,d] of graph.levels){if(!columns.has(d))columns.set(d,[]);columns.get(d).push(get(id))}
 for(let [d,list]of columns){
  list.sort(byTime);list.forEach((v,i)=>pos.set(v.id,{x:d*272,y:(i-(list.length-1)/2)*108}))
 }
 graph.pos=pos
 let dims=[...columns.keys()],mi=Math.min(...dims),mx=Math.max(...dims),span=(mx-mi)*272,maxH=Math.max(...[...columns.values()].map(a=>a.length))*108
 let z=clamp(Math.min((w-(card&&w>760?375:42))/(span+235),(h-165)/maxH),w<760?.76:.82,1.06)
 net={x:Math.min(2,Math.max(-2,(mx+mi)/2))*272+(card&&w>760?177/z:0),y:0,z}
 if(!card&&span*z+210>w)net.x=mi===0?Math.max(0,(w/2-108)/z):mx===0?Math.min(0,(108-w/2)/z):0
 if(w<760&&card)net.y=h*.2/z
 if(card&&w>=760)net.x=184/z
}
function renderGraph(){
 if(!graph)resetGraph()
 let g=graph,html='',paths='',scale=net.z
 ctx.fillStyle='#0b1823';ctx.fillRect(0,0,w,h)
 ctx.fillStyle='#91bcc42b';let a=atNet(0,0),unit=28*clamp(net.z,.6,1.3)
 for(let x=a[0]%unit;x<w;x+=unit)for(let y=a[1]%unit;y<h;y+=unit)ctx.fillRect(x,y,1.4,1.4)
 const pos=id=>atNet(g.pos.get(id).x,g.pos.get(id).y)
 for(let e of g.edges){
  let [x,y]=pos(e.from),[u,v]=pos(e.to)
  const side=u===x, sign=u<x?-1:1
  x+=100*scale*sign;u-=100*scale*(side?-1:sign)
  let mid=side?x+54*scale:(x+u)/2,col=colors[e.kind],dim=focus!==e.from&&focus!==e.to
  if(x>w&&u>w||x<0&&u<0||y<0&&v<0||y>h&&v>h)continue
  paths+='<g opacity="'+(dim?.61:1)+'"><path d="M'+x+' '+y+' C'+mid+' '+y+' '+mid+' '+v+' '+u+' '+v+'" stroke="'+col+'" fill="none" stroke-width="1.7" '+(['h','a','l','f'].includes(e.kind)?'stroke-dasharray="4 5"':'')+'/><path fill="'+col+'" d="M'+u+' '+v+'l'+(side?7:-7*sign)+' -4v8z"/></g>'
 }
 for(let [id] of g.levels){
  let n=get(id),[x,y]=pos(id)
  if(x<-180||x>w+180||y<-100||y>h+100)continue
  html+='<button class="node '+(id===focus?'focus':'')+(!available(n)?' locked':'')+'" data-do="node" data-id="'+esc(id)+'" style="left:'+x+'px;top:'+y+'px;--c:'+tint[n.k]+';transform:translate(-50%,-50%) scale('+scale+')"><span>'+ico(keys[n.k])+' '+fmt(n.y)+(!available(n)?ico('Lock'):'')+'</span><strong>'+esc(n.name)+'</strong></button>'
 }
 $('lines').innerHTML=paths;$('pins').innerHTML=html
 $('webhint').textContent=g.levels.size+' nodes · '+g.edges.length+' links'+(g.truncated?' · Largest branches folded':'')+(g.levels.size===1?' · No matches for these filters':'')
}
const refs={
 uruk:'https://www.metmuseum.org/essays/the-origins-of-writing',harappa:'https://www.harappa.com/answers/how-old-oldest-ancient-indus-writing',alex:'https://www.worldhistory.org/timeline/aristotle/',caesar:'https://lexundria.com/plut_caes/1.11.3/prr',sykes:'https://www.gov.il/en/pages/sykes-picot-agreement',missile:'https://history.state.gov/milestones/1961-1968/cuban-missile-crisis',invasion:'https://www.cfr.org/global-conflict-tracker/conflict/political-instability-iraq',arab:'https://www.un.org/unispal/en/timeline',hormuz:'https://dppa.un.org/en/node/137371',tikal:'https://whc.unesco.org/en/list/064/',edicts:'https://www.worldhistory.org/Edicts_of_Ashoka/',makasar:'https://www.nma.gov.au/defining-moments/resources/trade-with-the-makasar',aot:'https://teara.govt.nz/en/map/1772/the-direction-and-timing-of-settlement',Q160077:'https://www.ebsco.com/research-starters/history/siege-constantinople-1453/',Q179670:'https://www.museoliber.org/en/permanent-collection/main-pieces/battle-of-gaugamela/',damascus:'https://www.ungeneva.org/ar/news-media/press-briefing/2024/12/un-geneva-press-briefing-1',june:'https://dppa.un.org/en/speeches-and-statements/usg-dicarlo-urges-both-israel-and-iran-to-exercise-maximum-restraint'
}
const sources={people:['Pantheon 1.0','https://pantheon.world/data/datasets'],battles:['Every Battle · Wikidata','https://github.com/Tristan-Hotham/every-battle'],waratlas:['The War Atlas','https://github.com/Purcell-Analytics/war_atlas_data'],invent:['Inventions Map','https://github.com/Tristan-Hotham/inventions-map'],early:['Early Innovations','https://github.com/Tristan-Hotham/inventions-map'],lands:['Historical Basemaps','https://github.com/aourednik/historical-basemaps']}
const external=(url,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+ico('ArrowUpRight')+'</a>'
function row(n,rel='',act='node'){
 return '<button class="entry" data-do="'+act+'" data-id="'+esc(n.id)+'" style="--c:'+(colors[rel]||tint[n.k])+'">'+ico(keys[n.k])+'<span>'+esc(n.name)+'<small>'+fmt(n.y)+' · '+(threads[rel]||types[n.k])+'</small></span>'+ico(available(n)?'ChevronRight':'Lock')+'</button>'
}
function section(title,arr,isIn=false){
 if(!arr.length)return ''
 return '<div class="section">'+tag(title+' · '+arr.length)+arr.slice(0,6).map(e=>row(get(isIn?e.from:e.to),e.kind)).join('')+(arr.length>6?btn('links',null,'View all links','more','View all '+arr.length+' links','data-id="'+title+'"'):'')+'</div>'
}
function linksFor(n){
 let p=db.incoming.get(n.id)||[],f=db.outgoing.get(n.id)||[],context=e=>['a','l','h','f'].includes(e.kind)
 return {'Resulted in':f.filter(e=>!context(e)),'Upstream links':p.filter(e=>!context(e)),'Related history':f.filter(context),'Background':p.filter(context)}
}
function showCard(){
 const n=get(focus),locked=!available(n),sc=scenarios.findIndex(a=>a.id===focus)
 if(!n)return
 let links=linksFor(n),coreSrc=refs[n.id]||(/^Q\d+$/.test(n.id)?'https://www.wikidata.org/wiki/'+n.id:'https://openstax.org/details/books/world-history-volume-'+(n.y<1450?1:2))
 let citation=n.core?external(coreSrc,refs[n.id]?'Further reading':n.id.startsWith('Q')?'Wikidata':'World History · Further reading'):external(n.url||sources[n.src][1],n.url?'Record · '+sources[n.src][0]:sources[n.src][0])
 let date=n.y<-500&&!n.id.startsWith('Q')?'c. ':''
 let related=db.local(n,4).filter(a=>(a.y<=year()||free)&&a.core).sort((a,b)=>distance(n,a)-distance(n,b)).slice(0,3)
 const was=$('card').dataset.n===n.id?$('card').scrollTop:0
 $('card').dataset.n=n.id
 $('card').innerHTML='<div class="spread">'+tag((locked?'Preview · ':'')+types[n.k])+btn('close','X','Close details')+'</div><h2>'+esc(n.name)+'</h2><div class="date">'+date+fmt(n.y)+(n.end&&n.end!==n.y?' – '+fmt(n.end):'')+'</div><div class="place">'+ico('MapPin')+esc(n.place)+'</div><p>'+esc(n.desc)+'</p>'+(n.prec?'<small>Location '+(['own','exact'].includes(n.prec)?'from the event record':'approximated from a place record')+'</small>':'')+(n.snaps?'<small>Mapped in '+[...new Set(n.snaps)].map(fmt).join(', ')+'</small>':'')+'<div class="actions">'+(view==='web'?btn('backmap','Map','Show on map','main',locked?'Explore this year':'Show on map'):btn('web','Network','Trace lineage','main','Trace lineage'))+btn('near','LocateFixed','Nearby history','secondary','Nearby')+'</div>'+(sc>=0?btn('what','GitFork','Change the outcome','secondary full','Change the outcome','data-id="'+sc+'"'):'')+Object.entries(links).map(([k,a])=>section(k,a,['Upstream links','Background'].includes(k))).join('')+(related.length?'<div class="section">'+tag('Nearby through time')+related.map(a=>row(a)).join('')+'</div>':'')+'<div class="credit">'+citation+(n.wa?' '+external('https://thewaratlas.co/battles/'+n.wa,'War Atlas'):'')+'</div>'
 $('card').scrollTop=was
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
 showModal('Settings',toggle('music','Ambient music','Dusk · Piano, strings and oud')+'<label class="option">Volume<input id="volume" type="range" min="0" max="80" value="'+options.volume+'"></label>'+toggle('motion','Animation','Pulsing sites and moving trade routes')+toggle('archive','Local records','Reveal battles, people and inventions as you zoom.')+'<div class="section">'+tag('On this device')+'<p>'+known.size+' discoveries · '+done.size+' chains completed</p><div class="actions">'+btn('help','CircleHelp','How to play','secondary','Help')+btn('reset','RotateCcw','Reset chronicle','secondary','Reset progress')+'</div></div>')
}
function layers(){
 const y=snapshot()
 showModal('Map layers',toggle('borders','Territories',step===0?'Approximate river settlement zones':y?'Snapshot from '+fmt(y)+' · Approximate cultural and political areas':'No snapshot in this period')+toggle('routes','Trade and migration','Blue for exchange, coral for displacement.')+toggle('names','Place names')+toggle('grid','Coordinate grid')+toggle('archive','Local records','Zoom in to reveal nearby events.')+'<p>Coastlines and relief use modern geography. A mapped area can represent a culture, kingdom or colonial claim.</p>'+btn('world','Globe2','Show the whole world','secondary full','View whole world'))
}
function help(){
 showModal('How to play','<h3>Discover</h3><p>Inspect one new site per period, then select Advance time. Drag the map or pinch to zoom. A numbered pin opens a local list.</p><h3>Follow the connections</h3><p>Open Trace lineage on a card. Choose Entire lineage to explore past and future links, or solve a chain challenge. A lock marks a future preview.</p>'+legend()+'<h3>Explore any era</h3><p>Use Chronicle below the map to change years or open Free Explore. Search the full index at any time. Exploring ahead preserves your progress.</p><h3>Change an outcome</h3><p>Sandbox compares invented scenarios using shared rules. Its scores are game units, never historical estimates.</p>'+btn('credits','BookOpen','Sources and coverage','secondary full','Sources and coverage'))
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
function find(title='Search history',lst=null){
 query='';category='all';centerList=lst;finderPage=0
 showModal(esc(title),'<div class="searchbar">'+ico('Search')+'<input id="query" placeholder="Search a person, place or event" aria-label="Search entries" autocomplete="off"></div><div class="spread"><span id="found"></span><select id="filter" aria-label="Category"><option value="all">All types</option>'+Object.entries(types).map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join('')+'</select></div><div id="results"></div>',lst?'Local index':'World index')
 results()
 if(!lst&&w>700)$('query').focus()
}
function results(){
 if(!$('results'))return
 const key=normalize(query.trim()),needles=key.split(/\s+/)
 let res=(centerList||items).filter(n=>(category==='all'||n.k===category)&&(!key||needles.every(q=>(n.search??=normalize(n.name+' '+n.place+' '+fmt(n.y))).includes(q))))
 if(key)res.sort((a,b)=>Number(normalize(b.name)===key)-Number(normalize(a.name)===key)||Number(!!b.core)-Number(!!a.core)||Number(normalize(b.name).startsWith(key))-Number(normalize(a.name).startsWith(key)))
 const count=res.length,chunk=40
 $('found').textContent=count.toLocaleString('en')+' entries'+(loading?' · Indexing…':'')
 $('results').innerHTML=(count?res.slice(0,chunk*(finderPage+1)).map(n=>row(n,'','result')).join(''):'<p>No matches. Try another spelling or expand the filter.</p>')+(count>chunk*(finderPage+1)?btn('more',null,'Show more results','secondary full','Show more'):'')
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
  done.add(i);persist();showModal('Chain traced',tag(title)+'<p>'+chain.map(id=>esc(get(id).name)).join(' → ')+'</p><div class="actions">'+btn('trace','Route','More challenges','secondary','More chains')+btn('traceView','Network','Open lineage','main','Open lineage','data-id="'+n.id+'"')+'</div>');return
 }
 let edge=db.outgoing.get(n.id).find(e=>e.to===target.id)
 let pool=db.core.filter(a=>!chain.includes(a.id)&&a.y>=n.y).sort((a,b)=>Math.abs(target.y-a.y)-Math.abs(target.y-b.y))
 let choices=[...pool.slice(0,2),target].sort((a,b)=>a.name.localeCompare(b.name))
 showModal(esc(title),'<div class="meter"><b style="width:'+100*(pos+1)/chain.length+'%"></b></div><h3>'+esc(n.name)+' · '+fmt(n.y)+'</h3><p>'+esc(n.desc)+'</p>'+tag(threads[edge.kind]+' → '+hints.split('|')[pos+1])+choices.map(a=>row(a,'','answer')).join('')+(wrong?'<p class="wrong">That branch does not fit the clue. Try another link.</p>':''),'Trace the chain · '+(pos+1)+' / '+chain.length)
}
function showSim(){
 const s=scenarios[scene],p=get(s.id),r=simulate(s,alternate,turns,aid),base=simulate(s,false,turns,aid)
 const meter=(label,a,b,tail='')=>'<div class="measure"><div class="spread">'+label+'<b>'+a+tail+'</b></div><div class="meter"><b style="width:'+clamp(a,0,100)+'%"></b><i style="left:'+b+'%"></i></div></div>'
 $('sim').innerHTML=tag('What if · '+fmt(p.y))+'<select id="scene" aria-label="Turning point">'+scenarios.map((a,i)=>'<option '+(scene===i?'selected':'')+' value="'+i+'">'+get(a.id).name+'</option>').join('')+'</select><p>'+esc(s.facts)+'</p><div class="variants">'+[s.real,s.other].map((a,i)=>btn('alt',alternate===!!i?'Check':'GitFork',a,alternate===!!i?'chosen':'',a,'data-id="'+i+'"')).join('')+'</div>'+tag('Simulation · '+fmt(p.y+turns*s.step))+'<div class="two"><span>'+s.leaders[0]+'<b>'+r.land.filter(a=>!a).length+' / 5</b></span><span>'+s.leaders[1]+'<b>'+r.land.filter(Boolean).length+' / 5</b></span></div>'+meter(s.innovation,r.tech,base.tech,' / 100')+meter('Tension',r.tension,base.tension,' / 100')+'<label class="option">Diplomatic effort <input id="aid" type="range" min="0" max="100" step="5" value="'+aid+'"></label><p><strong>Simulated conflicts</strong><br>'+(r.wars.join(' · ')||'No new fronts')+'</p><button class="more" data-do="model">How the model works '+ico('CircleHelp')+'</button>'
 $('time').innerHTML='<div class="tempo">'+btn('simReset','RotateCcw','Reset scenario','back')+'<span class="mode">'+fmt(p.y+turns*s.step)+'<small> Turn '+turns+' / 10</small></span></div><input id="turn" type="range" aria-label="Simulation turn" min="0" max="10" value="'+turns+'">'+btn('simNext','ChevronsRight',turns===10?'Restart simulation':'Next turn','main',turns===10?'Restart':'Next turn')
}
function zoom(f,x=w/2,y=h/2){
 let a=view==='web'?net:cam,old=a.z
 a.z=view==='web'?clamp(old*f,.06,2.3):clamp(old*f,minZoom(),180)
 a.x+=(x-w/2)*(1/old-1/a.z)
 a.y+=(y-h/2)*(1/old-1/a.z)*(view==='web'?1:-1/1.12)
 bound();draw()
}
function bound(){
 if(view!=='web'){cam.x=clamp(cam.x,-174,174);cam.y=clamp(cam.y,-69,79)}
}
function openWeb(n,show=false){
 $('toast').hidden=true
 view='web';focus=n?.id||current()[0]?.id||db.core.filter(a=>a.y<=year()).at(-1).id;card=show;mode='both';filter='all';resetGraph();chrome();render()
}
function gotoMap(n){
 if(!available(n)){goFree(n.y);toast('Free Explore · Chronicle progress preserved')}
 view='map';inspect(n.id)
}
function openSim(id=scene){
 scene=+id;view='sim';card=false;focus=null;fitSim();chrome();render()
}
function closeCard(){
 card=false
 if(view==='map'){if(step===0)fit();else if(focus){let n=get(focus);cam.x=n.x;cam.y=n.z}focus=null}
 else if(view==='web')resetGraph()
 chrome();draw()
}
function prefMusic(on){
 options.music=on
 if(!on)music.pause()
 else{
  music.volume=options.volume/100
  music.play().catch(()=>{if(options.music)toast('Tap the sound button to enable music.')})
 }
 persist()
}
music.addEventListener('play',()=>{if(db)chrome()})
music.addEventListener('pause',()=>{if(db)chrome()})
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
 rest=setTimeout(()=>{if(options.music)music.play().catch(()=>{})},1800+Math.random()*3700)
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
 switch(action){
  case 'dismiss':modal.close();return
  case 'layers':layers();return
  case 'settings':settings();return
  case 'help':help();return
  case 'credits':credits();return
  case 'music':clearTimeout(rest);prefMusic(music.paused);return
  case 'search':find();return
  case 'trace':traceMenu();return
  case 'challenge':challenge(+id);return
  case 'answer':challenge(trace.i,trace.pos+(id===trace.next?1:0),id!==trace.next);return
  case 'period':find(fmt(year())+' · Period sites',current().length?current():db.core.filter(n=>n.y<=year()).slice(-10));return
  case 'cluster':find('Sites in this area',groups[+id].slice().sort(byTime));return
  case 'links':{
   let ins=['Upstream links','Background'].includes(id)
   find(id,linksFor(get(focus))[id].map(e=>get(ins?e.from:e.to)));return
  }
  case 'near':find('Within 350 km · All eras',db.local(get(focus),12).filter(a=>{
   let n=get(focus);return Math.hypot((a.x-n.x)*Math.cos(n.z*Math.PI/180),a.z-n.z)*111<=350
  }).sort(byTime));return
  case 'more':finderPage++;results();return
  case 'timeline':timeline();return
  case 'model':showModal('Simulation rules','<p>The first outcome sets initial access, tension and knowledge. Each turn, five strategic zones are tested in sequence.</p><p>Access, support from the preceding zone and diplomacy help open a zone. Tension raises resistance. A restricted zone above 61 tension generates a possible conflict.</p><p>Knowledge spreads faster through open zones. The gold tick is the baseline simulation with the same diplomatic effort. Both branches are illustrative, including zone outlines and war names.</p>','Sandbox · Game units');return
  case 'reset':showModal('Reset your chronicle?','<p>This clears discoveries and completed challenges saved in this browser.</p>'+btn('confirmReset','RotateCcw','Clear progress','secondary full','Clear progress'));return
 }
 if(modal.open)modal.close()
 switch(action){
  case 'confirmReset':known.clear();done.clear();step=frontier=0;save.chronStep=0;free=false;exact=null;home();break
  case 'home':case 'map':if(view==='web'&&focus&&available(get(focus)))gotoMap(get(focus));else home();break
  case 'backmap':gotoMap(get(focus));break
  case 'web':openWeb(get(focus));break
  case 'sim':openSim();break
  case 'what':openSim(id);break
  case 'node':if(view==='map'&&!available(get(id))){openWeb(get(id),true);break}inspect(id);break
  case 'result':if(!available(get(id))){goFree(get(id).y);toast('Free Explore · Your chronicle is saved.')}gotoMap(get(id));break
  case 'traceView':depth=1000;openWeb(get(id));break
  case 'jump':move(+id);break
  case 'free':goFree();home();break
  case 'chron':returnChronicle();break
  case 'world':card=false;focus=null;cam={x:6,y:11,z:minZoom()};chrome();draw();break
  case 'prev':move(step-1);break
  case 'next':move(step+1);break
  case 'close':closeCard();break
  case 'fit':if(view==='sim')fitSim();else if(view==='web')resetGraph();else if(card)center(get(focus));else fit();draw();break
  case 'plus':zoom(1.45);break
  case 'minus':zoom(1/1.45);break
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
 else if(e.target===$('modal'))$('modal').close()
})
document.addEventListener('submit',e=>{
 if(e.target.id!=='yearform')return
 e.preventDefault();let y=Number($('jumpyear').value)*($('bc').value==='BCE'?-1:1)
 if(!Number.isInteger(y)||y>2026||y< -3300||!y){$('jumpyear').setCustomValidity('Choose 3300 BCE to 2026 CE');$('jumpyear').reportValidity();return}
 goFree(y);$('modal').close();home();persist()
})
document.addEventListener('input',e=>{
 let a=e.target
 if(a.id==='query'){query=a.value;finderPage=0;results()}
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
 if(a.id==='depth'||a.id==='direction'){depth=+$('depth').value;mode=$('direction').value;resetGraph();render()}
 if(a.id==='scrub'){if(!free&&+a.value>frontier+Number(cleared(frontier))){toast('Locked period · Use Free Explore to jump ahead.');chrome()}else move(+a.value)}
 if(a.id==='scene'){turns=3;aid=50;openSim(a.value)}
 if(a.id==='turn'||a.id==='aid'){if(a.id==='aid')aid=+a.value;showSim();draw()}
})
const pointers=new Map();let drag=null
function gap(){let [a,b]=[...pointers.values()];return Math.hypot(b[0]-a[0],b[1]-a[1])}
stage.onpointerdown=e=>{
 if(e.target!==stage||e.button!==0)return
 stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])
 drag={x:e.clientX,y:e.clientY,total:0,pinch:pointers.size>1?gap():0}
 stage.classList.add('dragging')
}
stage.onpointermove=e=>{
 if(!pointers.has(e.pointerId)||!drag)return
 pointers.set(e.pointerId,[e.clientX,e.clientY])
 if(pointers.size>1){let g=gap();if(drag.pinch>1)zoom(g/drag.pinch);drag.pinch=g;drag.total=100;return}
 let a=view==='web'?net:cam,dx=e.clientX-drag.x,dy=e.clientY-drag.y
 drag.total+=Math.hypot(dx,dy);drag.x=e.clientX;drag.y=e.clientY;a.x-=dx/a.z;a.y+=dy/a.z*(view==='web'?-1:1/1.12);bound();draw()
}
stage.onpointerup=stage.onpointercancel=e=>{
 if(!drag||!pointers.has(e.pointerId))return
 pointers.delete(e.pointerId);stage.classList.remove('dragging')
 if(pointers.size){[drag.x,drag.y]=[...pointers.values()][0];drag.total=100;return}
 if(drag.total<5&&e.type==='pointerup'){
  let r=stage.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top
  if(card)closeCard()
  else if(view==='map'){
   let f=features.slice().reverse().find(([path])=>ctx.isPointInPath(path,x*dpr,y*dpr,'evenodd'))
   if(f)inspect(f[1])
  }
 }
 drag=null
}
stage.addEventListener('wheel',e=>{
 if(e.target.closest('aside,select'))return
 e.preventDefault();let r=stage.getBoundingClientRect();zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0025),e.clientX-r.left,e.clientY-r.top)
},{passive:false})
document.addEventListener('keydown',e=>{
 if(!db||$('modal').open||/INPUT|SELECT/.test(e.target.tagName)||e.ctrlKey||e.metaKey)return
 let k={ArrowRight:view==='sim'?'simNext':'next',ArrowLeft:view==='sim'?null:'prev','+':'plus','=':'plus','-':'minus','/':'search',Escape:card?'close':'home'}[e.key]
 if(k){e.preventDefault();act(k)}
})
window.addEventListener('resize',resize)
async function data(name){
 let r=await fetch('./data/'+name+'.json.gz');if(!r.ok)throw Error(name)
 let b=await r.arrayBuffer()
 if(new Uint8Array(b)[0]!==31)return JSON.parse(new TextDecoder().decode(b))
 return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
async function boot(){
 loadImages(draw)
 const str=await (await fetch('./data/chronicle.txt')).text();db=build(parseChronicle(str));items=[...db.core]
 if(free)step=save.viewStep??step
 resize();document.fonts.ready.then(draw)
 if(options.music)document.addEventListener('pointerdown',e=>{if(!e.target.closest('[data-do="music"]')&&options.music)prefMusic(true)},{once:true})
 try{
  const [people,innov,early,battles,territory]=await Promise.all(['biographies','innovations','early','conflicts','territories'].map(data))
  db.archive(people,innov,early,battles,territory);lands=territory;snapshots=Object.keys(lands).map(Number).sort((a,b)=>a-b)
  items=[...db.nodes.values()];loading=false;archiveReady=true
  if($('modal').open&&$('results'))results()
  if(card)showCard();if(view==='web')resetGraph();draw()
 }catch(e){console.error(e);loading=false;toast('The extended index could not load. Reload to retry.')}
}
boot().catch(e=>{console.error(e);toast('Unable to load the chronicle. Please reload.')})
