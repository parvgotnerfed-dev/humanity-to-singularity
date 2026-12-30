// Investigations use the atlas's own evidence. A date comparison must never
// silently turn a nearby event or a shared campaign into a causal link.
import {fmt,serial,threads} from './engine.mjs?v=2'

// These questions paraphrase entries in chronicle.txt. Only use each one
// when the corresponding typed edge exists in the requested direction.
const questions={
 uruk:{
  script:'A storehouse needs to track grain and labour. Which invention lets its accountants keep a record?',
  dyn:'Which rival courts later used clay records while competing over fields and waterways?'
 },
 harappa:{mature:'Bricks follow common proportions and merchants use standard weights. Which settlements share these practices?'},
 egypt:{old:'Which later court could gather the grain, labour and stoneworkers needed to build on a huge scale?'},
 Q203729:{kadesh:'Neither side eliminated its rival. Which agreement turned that stalemate into a pledge of mutual aid?'},
 Q179670:{Q201526:'In which earlier battle did Alexander break the Persian line before turning south?',hellen:'Alexander died without a clear heir. What became of the territories he conquered?'},
 kalinga:{ashoka:'A Mauryan ruler recorded his remorse after the conquest. Whose policy can you trace through inscriptions?',edicts:'Which evidence would help you test whether the ruler publicly urged restraint after the war?'},
 Q179591:{punic:'A struggle over Sicily pitted two Mediterranean powers against each other. Which wars included this battle?',Q200056:'Hannibal had encircled a Roman army. Where did Scipio later defeat him?'},
 Q605321:{mughal:'Which later ruler combined military campaigns, marriage alliances and changes to taxation to consolidate the empire?'},
 Q203233:{eastIndia:'Which trading organisation had acquired the private armies and fortified settlements needed to intervene in Bengal?',Q2355467:'Which later victory preceded the grant of revenue rights that helped finance further expansion?'},
 Q2355467:{Q203233:'Which earlier victory gave the Company decisive influence at the Bengal court?',rebellion:'Which revolt ended with the Crown taking direct control from the Company?'},
 rebellion:{Q2355467:'Which Company victory preceded a grant of revenue rights in Bengal, Bihar and Orissa?',partition:'Which later turning point brought independence, mass migration and communal killings?'},
 thirty:{west:'Which settlement revised political and religious rights in the Holy Roman Empire and ended the war?'},
 ww1:{versailles:'Which postwar settlement imposed territorial losses and reparations on Germany?',russia:'Wartime shortages undermined a monarchy. Which upheaval brought the Bolsheviks to power?'},
 ottomanWar:{sykes:'Which secret plan divided Ottoman lands into proposed spheres of influence?',mudros:'Which agreement ended Ottoman fighting and preceded occupation?'},
 ww2:{versailles:'Which earlier settlement left grievances over reparations and lost territory that German nationalists exploited?',depress:'Which economic shock spread through credit and trade, causing mass unemployment?',cold:'With the war over, the US and Soviet Union backed opposing alliances. Which rivalry took shape?',un:'Which postwar institution gave five permanent members a veto in its Security Council?',Q38789:'Where did an encirclement of the German Sixth Army reverse the course of the Eastern Front?',Q52418:'Which attack on a fleet brought the United States into the war?'},
 suezC:{suez:'What shortened sea routes between Europe and Asia and made control of this waterway strategically important?',six:'Which later conflict placed Sinai, Gaza and the Golan Heights under Israeli control?'},
 six:{oct:'Which war began when Egyptian and Syrian forces attacked across the lines established in 1967?'},
 oct:{camp:'Which talks paved the way for a treaty with Egypt and Israeli withdrawal from Sinai?'},
 iraqIran:{gulf:'Iraq had built up heavy wartime debts. Which invasion followed amid disputes over debt and oil?'},
 gulf:{iraqIran:'Which eight-year conflict left Iraq deeply in debt before the invasion of Kuwait?'},
 syria:{spring:'Which wave of protests against repression and economic hardship spread across borders?',damascus:'Where did an opposition offensive bring the Assad government to an end?'},
 gaza:{redsea:'Which shipping disruption led carriers to bypass Suez and sail around Africa?'}
}
const shuffle=list=>{
 for(let i=list.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[list[i],list[j]]=[list[j],list[i]]
 }
 return list
}
const span=(a,b)=>Math.hypot(a.x-b.x,(a.z-b.z)*1.12)
const years=(a,b)=>Math.abs(serial(a.y)-serial(b.y))
export const coordinate=n=>Math.abs(n.z).toFixed(1)+'° '+(n.z<0?'S':'N')+'  '+Math.abs(n.x).toFixed(1)+'° '+(n.x<0?'W':'E')
export const canInvestigate=n=>!!n&&(n.core||n.k==='w'||n.k==='a')

function evidence(db,root){
 const chosen=[{node:root,kind:'site',label:root.k==='a'?'First indexed site':'Map location'}]
 const custom=questions[root.id]||{}
 function add(node,kind){
  if(chosen.length===3||chosen.some(q=>q.node.y===node.y||q.node.name===node.name))return
  const earlier=node.y<root.y
  chosen.push({node,kind,label:kind==='compare'?'Time comparison':threads[kind],
   direction:earlier?'Earlier':'Later',prompt:custom[node.id]})
 }
 const neighbors=(edges,key)=>shuffle((edges||[]).filter(e=>!['l','a','f'].includes(e.kind)&&db.nodes.get(e[key]).core)
  .map(e=>({node:db.nodes.get(e[key]),kind:e.kind})))
  .sort((a,b)=>Number(!!custom[b.node.id])-Number(!!custom[a.node.id])||Number(a.kind==='h')-Number(b.kind==='h'))
 const before=neighbors(db.incoming.get(root.id),'from'),after=neighbors(db.outgoing.get(root.id),'to')
 // Prefer a link on each side. Where a battle belongs to a campaign with
 // a guided entry, allow the entry as context, never as an asserted cause.
 for(const pick of [before[0],after[0],...before.slice(1),...after.slice(1)])if(pick)add(pick.node,pick.kind)
 if(chosen.length<3&&!root.core){
  const group=root.k==='a'?root.id:db.incoming.get(root.id)?.find(e=>e.kind==='a')?.from
  for(const e of db.incoming.get(group)||[])if(e.kind==='a'&&db.nodes.get(e.from).core)add(db.nodes.get(e.from),'a')
 }
 // Supplement sparse archive records with explicit comparisons. Prefer
 // geographically close, similar-era guided records that have real text.
 if(chosen.length<3){
  const score=n=>years(n,root)+span(n,root)*(root.y<1500?4:1)
  const nearby=db.core.slice().sort((a,b)=>score(a)-score(b))
  for(const dir of [-1,1])if(!chosen.some(q=>Math.sign(q.node.y-root.y)===dir)){
   const pick=nearby.find(n=>Math.sign(n.y-root.y)===dir&&n.name!==root.name)
   if(pick&&score(pick)<score(nearby[0])+250)add(pick,'compare')
  }
  for(const n of nearby){if(chosen.length===3)break;add(n,'compare')}
 }
 return chosen
}

// Use actual mapped points as alternatives. Favor the same type and period
// for text clues. For the location puzzle spread sites across distinct areas.
function choices(db,round,story){
 const n=round.node,locate=round.kind==='site'
 const candidates=db.core.filter(a=>!story.some(q=>q.node.name===a.name))
 const score=a=>locate?Math.abs(span(n,a)-42)+Math.random()*25:
  Math.log1p(years(n,a))+(n.k===a.k?0:2)+Math.random()*1.8
 const ranked=candidates.map(a=>[a,score(a)]).sort((a,b)=>a[1]-b[1])
 const pool=[n]
 for(const [a] of ranked){
  if(pool.every(b=>span(a,b)>(locate?24:6)&&a.name!==b.name))pool.push(a)
  if(pool.length===3)break
 }
 return shuffle(pool)
}

export function investigate(db,root){
 const story=evidence(db,root)
 for(const q of story){
  q.choices=choices(db,q,story)
  q.answer=q.choices.indexOf(q.node)
  if(q.kind==='site'){
   const lng=q.choices.slice().sort((a,b)=>a.x-b.x)
   const lat=q.choices.slice().sort((a,b)=>b.z-a.z)
   const axis=lng[2].x-lng[0].x>lat[0].z-lat[2].z?lng:lat
   const where=axis===lng?['westernmost','middle','easternmost']:['northernmost','middle','southernmost']
   const rank=axis.indexOf(q.node)
   const clue=rank===1?'Find the middle pin from '+(axis===lng?'west to east.':'north to south.'):'Look for the '+where[rank]+' pin.'
   q.hint=coordinate(q.node)+' · '+clue
  }else q.hint=fmt(q.node.y)+' · '+q.node.place
  q.misses=new Set()
 }
 const order=shuffle(story.slice())
 if(order.every((q,i)=>!i||order[i-1].node.y<q.node.y))order.push(order.shift())
 return {root,story,order,step:0,sorted:[]}
}

export function respond(game,index){
 const q=game.story[game.step]
 if(q){
  if(q.solved||!q.choices[index]||q.misses.has(index))return
  if(index===q.answer)q.solved=true
  else q.misses.add(index)
 }else{
  const selected=game.order[index]
  if(!selected||game.sorted.includes(selected))return
  const first=Math.min(...game.order.filter(a=>!game.sorted.includes(a)).map(a=>a.node.y))
  if(selected.node.y===first){game.sorted.push(selected);game.correction=null}
  else game.correction=selected
 }
}

// Fit all three actual coordinates. Closely spaced labels keep a leader to
// the exact point. The text controls always remain usable at any zoom.
export function frame(points,w,h){
 const xs=points.map(p=>p.x),ys=points.map(p=>p.z)
 const west=Math.min(...xs),east=Math.max(...xs),south=Math.min(...ys),north=Math.max(...ys)
 const z=Math.max(.1,Math.min(30,Math.max(1,w-104)/(east-west+8),Math.max(1,h-110)/((north-south)*1.12+8)))
 return {x:(west+east)/2,y:(north+south)/2,z}
}
export function separate(points,w,h){
 const occupied=[]
 return points.map(([px,py])=>{
  let x=px,y=py
  if(px>=0&&px<=w&&py>=0&&py<=h){
   outer:for(let r=0;r<=120;r+=12)for(let i=0;i<12;i++){
    const a=px+r*Math.cos(i*Math.PI/6),b=py+r*Math.sin(i*Math.PI/6)
    if(a>=25&&a<=w-25&&b>=25&&b<=h-25&&occupied.every(o=>Math.hypot(a-o.x,b-o.y)>49)){
     x=a;y=b;break outer
    }
   }
  }
  occupied.push({x,y})
  return {px,py,x,y}
 })
}
