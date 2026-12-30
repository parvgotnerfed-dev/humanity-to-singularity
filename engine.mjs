import {whatifs} from './data/whatifs.mjs'
import {lineage} from './data/lineage.mjs'
export const types={c:'Civilization',w:'Conflict',p:'Person',t:'Turning point',i:'Innovation',b:'Diplomacy',r:'Trade route',a:'Campaign group',f:'Participant'}
export const threads={m:'Mentorship',g:'Knowledge',e:'Emulation',r:'Conflict',b:'Exchange & diplomacy',d:'Consequence',h:'Historical context',a:'Grouped conflict',f:'Participation',l:'Local context'}
export const colors={m:'#f8cd76',g:'#f8cd76',e:'#f8cd76',r:'#ff7967',b:'#79aaff',d:'#5de8dc',h:'#92a3b5',a:'#e79a89',f:'#e79a89',l:'#92a3b5'}
export const fmt=y=>Math.abs(y)+(y<0?' BCE':' CE')
export const era=y=>y<-2200?'Early Bronze Age':y<-1200?'Bronze Age':y<-550?'Iron Age':y<500?'Classical Era':y<1450?'Medieval Era':y<1760?'Early Modern Era':y<1914?'Industrial Era':y<1946?'World Wars':y<1992?'Cold War':'Contemporary Era'
export const serial=y=>y<0?y+1:y
export const historical=n=>n<=0?n-1:n
export const byTime=(a,b)=>a.y-b.y
export function parseChronicle(str){
 const nodes=[],edges=[]
 for(const line of str.trim().split(/\r?\n/)){
  if(!line || line.startsWith('#'))continue
  let [meta,name,place,desc,links]=line.split('|'),[id,y,x,z,k]=meta.split(' ')
  nodes.push({id,y:+y,x:+x,z:+z,k,name,place,desc,core:true})
  for(const link of links.split(' ').filter(Boolean)){
   let [from,kind]=link.split(':')
   edges.push({from,to:id,kind})
  }
 }
 return {nodes:nodes.sort(byTime),edges}
}
// The clock uses historical years outside, contiguous ordinal years inside.
export function clock(core){
 let out=[-3300], now=-3300
 while(now<2026){
  const max=now<-800?500:now<1400?100:now<1800?50:now<1900?25:10
  const window=core.filter(n=>n.y>now&&serial(n.y)-serial(now)<=max)
  let step=max
  if(now>=-800&&window.length>7&&max>=50)step=max/2
  let end=Math.min(2026,historical(serial(now)+Math.round(step)))
  if(now<0&&end>1)end=1
  if(now===1)end=100
  if(now<1800&&end>1800)end=1800
  if(!core.some(n=>n.y>now&&n.y<=end))end=core.find(n=>n.y>now)?.y??2026
  out.push(end);now=end
 }
 return out
}
export function build(core){
 const nodes=new Map(),incoming=new Map(),outgoing=new Map(),names=new Map(),cells=new Map()
 const key=(x,z)=>Math.floor(x/5)+':'+Math.floor(z/5)
 function add(n){
  if(nodes.has(n.id))return nodes.get(n.id)
  nodes.set(n.id,n)
  if(!names.has(n.name))names.set(n.name,n)
  const cell=key(n.x,n.z);if(!cells.has(cell))cells.set(cell,[])
  cells.get(cell).push(n);return n
 }
 function link(from,to,kind){
  if(from===to||!nodes.has(from)||!nodes.has(to))return
  let e={from,to,kind}
  if(!outgoing.has(from))outgoing.set(from,[])
  if(!incoming.has(to))incoming.set(to,[])
  outgoing.get(from).push(e);incoming.get(to).push(e)
 }
 for(const n of core.nodes)add(n)
 for(const e of core.edges)link(e.from,e.to,e.kind)
 const years=clock(core.nodes),bucket=y=>years.findIndex(t=>t>=y)
 const batch=i=>core.nodes.filter(n=>n.y<=years[i]&&n.y>(years[i-1]??-3301))
 function local(n,r=4){
  let all=[]
  for(let i=Math.floor((n.x-r)/5);i<=Math.floor((n.x+r)/5);i++)for(let j=Math.floor((n.z-r)/5);j<=Math.floor((n.z+r)/5);j++)
   for(let a of cells.get(i+':'+j)||[])if(a!==n&&Math.hypot(n.x-a.x,n.z-a.z)<=r)all.push(a)
  return all
 }
 function region(n){
  let a=local(n,8).filter(x=>x.core)
  return a.sort((u,v)=>distance(n,u)-distance(n,v))[0]
 }
 function* archiveSteps(people,innov,early,battles,lands){
  let count=0
  for(let [id,name,y,x,z,job,city]of people){
   if(++count%350===0)yield
   if(names.has(name)&&names.get(name).k==='p')continue
   add({id:'P'+id,name,y,x,z,k:'p',place:city,desc:job+' · Recorded birthplace. '+(y<0?'Ancient dates and identities can be uncertain or traditional.':'Date denotes birth, not public activity.'),src:'people',url:'https://en.wikipedia.org/?curid='+id})
  }
  for(let [id,name,y,x,z,place,category,who,how] of innov){
   place=place||'Approximate location'
   let n=add({id:'I'+id,name,y,x,z,k:'i',place,desc:category+'. Mapped by '+how+'. '+(who?'Credited to '+who+'.':''),src:'invent',url:'https://www.wikidata.org/wiki/'+id})
   for(let person of who.split('; ')){
    if(!person)continue
    let p=names.get(person)
    if(!p)p=add({id:'author'+person,name:person,y,x,z,k:'p',place,desc:'Associated with '+name+'. Date and location follow the innovation record.',src:'invent',url:n.url})
    if(p.k==='p'&&p.y<=y)link(p.id,n.id,'g')
   }
  }
  for(let [id,name,y,x,z,place,cat,date] of early)add({id:'E'+id,name,y,x,z,k:'i',place,desc:cat+' · '+date+'. Approximate regional evidence. Several independent origins may exist.',src:'early'})
  const resolve=name=>name.startsWith('@')?name.slice(1):names.get(name)?.id
  for(const [a,b,type] of lineage)link(resolve(a),resolve(b),type)
  const conflicts=new Map(),fighters=new Map()
  const campaigns={'World War I':'ww1','World War II':'ww2','Civil War in Syria':'syria','Syrian Civil War':'syria','French Revolutionary Wars':'french','American Civil War':'civil','American Revolutionary War':'america',"Seven Years' War":'seven',"Thirty Years' War":'thirty','Napoleonic Wars':'napoleon','Second Punic War':'punic','First Punic War':'punic','Third Punic War':'punic','Korean War':'korea','Wars of Alexander the Great':'alex','Vietnam War':'vietnam','War in Afghanistan (2001 to 2021)':'sept','Iran-Iraq War':'iraqIran','Russo-Japanese War':'russo','Gulf War':'gulf','Iraq War':'invasion'}
  for(let [id,name,y,x,z,place,group,prec,rank,members=[],result,slug] of battles){
   if(++count%350===0)yield
   let sides=[...new Set(members.map(a=>a[1]).filter(Boolean))]
   let n=add({id,name,y,x,z,k:'w',place:place||group||'Battle site',desc:[group&&group!==place?group:'',sides.join(' / '),result].filter(Boolean).join(' · ')||'Battle recorded at this location. No outcome is supplied by the index.',src:'battles',rank,url:'https://www.wikidata.org/wiki/'+id})
   n.prec=prec;n.wa=slug
   if(group&&group!==name){
    let a=conflicts.get(group)
    if(!a){
     a={id:'W'+conflicts.size,name:group,k:'a',y:n.y,end:n.y,x,z,place:'Conflict index',desc:'Range and location follow the indexed engagements. A group can include multiple campaigns.',src:'battles'}
     conflicts.set(group,a);add(a)
     if(campaigns[group])link(campaigns[group],a.id,'a')
    }
    if(n.y<a.y)Object.assign(a,{y:n.y,x,z})
    a.end=Math.max(a.end,n.y);link(a.id,id,'a')
   }
   for(let [who,side] of members){
    let f=names.get(who)
    if(!f||f.k!=='p'||f.y>y||y-f.y>110){
     let key=who+'|'+side
     f=fighters.get(key)
     if(!f){
      f=add({id:'F'+fighters.size,name:who,k:'f',y,x,z,place:side||'Campaign record',desc:'Listed participant or unit. Date and point refer to the earliest indexed engagement under this name and side.',src:'waratlas'})
      fighters.set(key,f)
     }
     if(y<f.y)Object.assign(f,{y,x,z})
    }
    link(f.id,id,'f')
   }
  }
  let seen=new Map()
  for(let y of Object.keys(lands).map(Number).sort((a,b)=>a-b)){
   for(let a of lands[y]){
   if(++count%350===0)yield
    let [name,parent,x,z]=a,key=name+'|'+parent
    if(!seen.has(key)){
     let n=add({id:'T'+seen.size,k:'c',name,y,x,z,place:parent||'Historical map',desc:'Cultural or political area in the atlas. Dates indicate mapped snapshots, not founding or dissolution.',src:'lands',snaps:[]})
     seen.set(key,n)
    }
    let n=seen.get(key);n.snaps.push(y);a.push(n.id)
   }
  }
  // Link like-named mapped regions to their other snapshots, never as asserted causes.
  for(let a of seen.values()){
   if(++count%350===0)yield
   const other=names.get(a.name)
   if(other!==a&&other.k==='c')link(other.id,a.id,'l')
   if(a.place!=='Historical map'){
    const parent=names.get(a.place)
    if(parent&&parent.k==='c'&&parent!==a&&parent.name!==a.name)link(parent.id,a.id,'l')
   }
  }
  cells.clear()
  for(let n of nodes.values()){let k=key(n.x,n.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(n)}
 }
 function archive(...tables){
  const steps=archiveSteps(...tables)
  while(!steps.next().done){}
 }
 return {archiveSteps,core:core.nodes,nodes,incoming,outgoing,local,region,years,batch,bucket,archive,cells}
}
export const distance=(n,a)=>Math.hypot(n.x-a.x,n.z-a.z, (a.y-n.y)/45)
export function traverse(db,id,depth=2,mode='both',filter='all',limit=120){
 let levels=new Map([[id,0]]),edges=new Set(),extra=[],truncated=false,parent=new Map()
 for(let dir of mode==='both'?[-1,1]:mode==='past'?[-1]:[1]){
  let queue=[[id,0]],visited=new Set([id])
  for(let [v,d] of queue){
   if(d>=depth)continue
   let list=(dir===1?db.outgoing:db.incoming).get(v)||[]
   for(let e of list){
    if(filter==='causal'&&['h','l','a','f'].includes(e.kind))continue
    let target=dir===1?e.to:e.from
    if(limit!==Infinity&&d>0&&['a','l','f'].includes(e.kind)&&db.nodes.get(id).core&&db.nodes.get(v).core)continue
    if(!levels.has(target)&&!db.nodes.get(target).core&&extra.length>limit&&['a','l','f'].includes(e.kind)){truncated=true;continue}
    edges.add(e)
    if(!visited.has(target)){
     visited.add(target);queue.push([target,d+1])
     if(!levels.has(target)){parent.set(target,v);levels.set(target,dir*(d+1));if(!db.nodes.get(target).core)extra.push(target)}
    }
   }
  }
 }
 if(levels.size===1&&filter==='all'){
  let n=db.nodes.get(id)
  let close=db.local(n,7).sort((a,b)=>distance(n,a)-distance(n,b)).slice(0,6)
  if(!close.length)close=db.core.filter(a=>a!==n&&Math.hypot(a.x-n.x,a.z-n.z)<18).sort((a,b)=>distance(n,a)-distance(n,b)).slice(0,2)
  for(let a of close){
   let prev=a.y<n.y
   if((prev&&mode==='future')||(!prev&&mode==='past'))continue
   levels.set(a.id,prev?-1:1);parent.set(a.id,id)
   edges.add({from:prev?a.id:id,to:prev?id:a.id,kind:'l'})
  }
 }
 return {levels,edges:[...edges],truncated,parent}
}
export const scenarios=[
 ...whatifs,
 {id:'Q179670',other:'Persia holds the line',real:'Macedonian breakthrough',sites:['Nineveh','Babylon','Susa','Persepolis','Ecbatana'],coords:[[43.15,36.35],[44.42,32.54],[48.26,32.19],[52.89,29.94],[48.5,34.8]],leaders:['Macedon','Persia'],innovation:'Greek scholarship',wars:['Tigris crossing','Siege of Babylon','Susiana campaign','Persian Gates','Median revolt'],facts:'Alexander took Babylon, Susa and Persepolis. His successors divided the empire.',step:2},
 {id:'Q160077',other:'The siege is lifted',real:'Ottoman victory',sites:['Constantinople','Galata','Thrace','Morea','Trebizond'],coords:[[28.97,41.01],[29.1,41.22],[26.4,41.4],[22.4,37.5],[39.7,41.0]],leaders:['Ottomans','Byzantine allies'],innovation:'Siege artillery',wars:['Bosporus blockade','Galata siege','Thracian campaign','Morea expedition','Black Sea campaign'],facts:'Mehmed II made the city an Ottoman capital. Morea and Trebizond fell in the following decade.',step:3},
 {id:'missile',other:'Air strikes begin',real:'Negotiated withdrawal',sites:['Cuba','Florida Strait','Bahamas passage','Jamaica passage','Yucatán Channel'],coords:[[-82.4,23.1],[-81.3,24.5],[-77,25],[-76.8,18],[-85.7,21.6]],leaders:['Civil access','Military restrictions'],innovation:'Crisis communications',wars:['Cuban air conflict','Naval escalation','Atlantic blockade','Caribbean intervention','Regional war'],facts:'A negotiated withdrawal ended the crisis. A direct communications link followed in 1963.',step:1,mod:[-5,3,7,2,4]},
 {id:'Q203729',other:'Egypt holds Kadesh',real:'Hittite position holds',sites:['Kadesh','Homs','Byblos','Aleppo','Damascus'],coords:[[36.5,34.55],[36.7,34.74],[35.65,34.1],[37.16,36.2],[36.29,33.51]],leaders:['Hittite bloc','Egyptian bloc'],innovation:'Chariot techniques',wars:['Orontes clash','Siege of Homs','Coastal campaign','Northern campaign','Damascus revolt'],facts:'Egypt failed to take Kadesh. The two powers eventually agreed to mutual aid.',step:3,mod:[4,10,-16,14,-7]},
 {id:'tikalRise',other:'Kaanul prevails',real:'Tikal recovers',sites:['Tikal','Uaxactun','Calakmul','Caracol','Palenque'],coords:[[-89.62,17.22],[-89.63,17.4],[-89.81,18.1],[-89.12,16.76],[-92.04,17.48]],leaders:['Tikal allies','Kaanul allies'],innovation:'Stela carving',wars:['Petén campaign','Uaxactun raid','Northern siege','Belize valley war','Western revolt'],facts:'In 695 Tikal defeated its powerful rival. New royal monuments marked the city’s revival.',step:5,mod:[10,-6,-30,16,6]},
 {id:'Q203233',other:'The nawab wins',real:'Company victory',sites:['Plassey','Murshidabad','Calcutta','Patna','Buxar'],coords:[[88.25,23.8],[88.27,24.18],[88.36,22.57],[85.1,25.6],[83.98,25.56]],leaders:['Company','Bengal allies'],innovation:'Artillery exchange',wars:['Nadia skirmish','Capital siege','Hooghly blockade','Patna expedition','Buxar campaign'],facts:'Company influence expanded after Plassey. Buxar and the revenue grants of 1765 strengthened it.',step:2,mod:[12,-6,19,5,-19]},
 {id:'Q302519',other:'Italian breakthrough',real:'Ethiopian victory',sites:['Adwa','Aksum','Mekelle','Gondar','Addis Ababa'],coords:[[38.9,14.16],[38.72,14.13],[39.47,13.5],[37.47,12.6],[38.75,9.03]],leaders:['Ethiopia','Italy'],innovation:'Telegraph links',wars:['Adwa front','Aksum siege','Mekelle expedition','Gondar campaign','Capital blockade'],facts:'Ethiopia won at Adwa and secured recognition of its sovereignty in the Treaty of Addis Ababa.',step:1,mod:[2,-10,20,15,19]},
 {id:'caj',other:'Atahualpa escapes',real:'Atahualpa captured',sites:['Cajamarca','Trujillo','Lima','Cusco','Quito'],coords:[[-78.51,-7.16],[-79,-8.12],[-77,-12],[-71.97,-13.52],[-78.47,-.18]],leaders:['Spanish allies','Inca allies'],innovation:'Equestrian skills',wars:['Cajamarca revolt','Coastal raid','Rímac campaign','Cusco siege','Quito campaign'],facts:'Atahualpa was captured and later executed. Spanish forces and their Indigenous allies entered Cusco in 1533.',step:2,mod:[0,7,14,-9,-26]}
]
// All quantities are game units. Shared rules propagate local control, diffusion and conflict.
export function simulate(s,alt,turns,aid=50){
 const initial=alt?s.start??[73,34,12,[1,1,1,1,1]]:[31,68,34,[0,1,1,1,1]]
 let [tension,access,tech,zones]=initial,land=zones.slice(),wars=[],log=[]
 for(let t=0;t<turns;t++){
  let old=land.slice(),index=t%5
  let pressure=access+aid*.28+(index&&!old[index-1]?15:0)-tension*.38+(s.mod?.[index]||0)
  if(pressure>=44+index*3)land[index]=0
  if(tension>61&&land[index]===1&&!wars.includes(s.wars[index]))wars.push(s.wars[index])
  let open=land.filter(v=>v===0).length
  tech=Math.min(100,tech+Math.round((100-tech)*(access+open*6)/500))
  access=Math.min(100,Math.max(5,access+Math.floor((aid-35)/5)+open*2-(tension>60?4:0)))
  tension=Math.max(0,Math.min(100,tension+4+land[index]*4-Math.round(aid/6)-open))
  log.push([open,tech,tension,wars.length])
 }
 const phase=turns<3?0:turns<7?1:land.filter(Boolean).length>=3?2:3
 const story=alt?s.story?.[phase]:null
 return {land,wars,tech,tension,access,log,story}
}
