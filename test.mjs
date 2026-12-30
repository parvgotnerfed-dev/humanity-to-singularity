import {neighborhood,slots} from './connections.mjs'
import {readFileSync as read} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {parseChronicle,build,traverse,scenarios,simulate,serial,types,threads} from './engine.mjs'
import {lineage} from './data/lineage.mjs'
const raw=parseChronicle(read('data/chronicle.txt','utf8')),db=build(raw)
assert.equal(raw.nodes.length,db.nodes.size)
assert.equal(db.batch(0).length,2)
assert.equal(db.years.at(-1),2026)
assert.equal(db.years[0],-3300)
for(const [i,t]of db.years.entries()){
 assert(t&&db.batch(i).length)
 if(i)assert(serial(t)>serial(db.years[i-1]))
}
assert.deepEqual(db.years.flatMap((_,i)=>db.batch(i)),raw.nodes)
for(let e of raw.edges){
 assert(threads[e.kind])
 assert(db.nodes.get(e.from).y<=db.nodes.get(e.to).y)
}
let arrays=['biographies','innovations','early','conflicts','territories'].map(n=>JSON.parse(gunzipSync(read('data/'+n+'.json.gz'))))
db.archive(...arrays)
const total=[...db.nodes.values()],edges=[...db.outgoing.values()].flat()
for(const n of total){
 assert(n.name&&n.id&&n.y&&types[n.k]&&n.place&&Math.abs(n.x)<=180&&Math.abs(n.z)<=90&&db.bucket(n.y)>=0,n.id)
}
for(const [from,to,rel] of lineage){
 const key=s=>s[0]==='@'?s.slice(1):total.find(n=>n.name===s)?.id
 assert(db.outgoing.get(key(from))?.some(e=>e.to===key(to)&&e.kind===rel),from+' to '+to)
}
for(let e of edges)assert(db.incoming.get(e.to).includes(e))
let paths=read('app.mjs','utf8').split('const paths=[')[1].split('\n]')[0].split('\n').filter(Boolean)
for(let line of paths){
 const p=line.split("'")[3].split(' ')
 assert.equal(line.split("'")[5].split('|').length,p.length)
 for(let i=1;i<p.length;i++)assert(db.outgoing.get(p[i-1])?.some(e=>e.to===p[i]),p[i-1]+' to '+p[i])
}
for(let n of raw.nodes){
 let g=traverse(db,n.id,1000)
 for(let e of g.edges)assert(g.levels.has(e.to)&&g.levels.has(e.from))
}
assert(traverse(db,'socrates',1000).levels.has('napoleon'))
assert(traverse(db,'hormuz',1000,'past').levels.has('alex'))
assert(traverse(db,'caesar',3,'both','causal').edges.every(e=>!'aflh'.includes(e.kind)))
for(let s of scenarios){
 assert(db.nodes.has(s.id))
 let one=simulate(s,true,5),two=simulate(s,false,5)
 assert.notDeepEqual(one.land,two.land)
 assert.notEqual(one.tech,two.tech)
 assert.notEqual(one.wars.length,two.wars.length)
 assert.deepEqual(one,simulate(s,true,5))
 for(let a of [0,50,100])for(let t=0;t<=10;t++){
  let r=simulate(s,true,t,a)
  assert([r.tech,r.tension,r.access].every(v=>v>=0&&v<=100))
 }
}
// The map and board should scale with the viewport, even for the largest campaigns.
const full=traverse(db,'ww2',2,'both','all',Infinity)
assert(!full.truncated&&full.levels.size>149)
assert(full.levels.has('Q38789'))
const deep=traverse(db,'ww2',1000,'both','all',Infinity)
assert(deep.levels.has('sputnik'))
for(const [id,d] of deep.levels){
 if(!d)continue
 const parent=deep.parent.get(id)
 assert.equal(Math.abs(deep.levels.get(parent)),Math.abs(d)-1)
 assert(deep.edges.some(e=>d>0?e.from===parent&&e.to===id:e.to===parent&&e.from===id))
}
const rails=neighborhood(db,'ww2','all')
assert(rails[1].some(x=>x.node.id==='cold'))
assert(rails[0].some(x=>x.node.id==='versailles'))
assert(neighborhood(db,'ww2','causal').flat().every(({e})=>!'aflh'.includes(e.kind)))
const big=rails[1].find(x=>x.node.k==='a').node
const group=neighborhood(db,big.id,'all')
assert(group[1].length>120)
assert.equal(group[1].length,db.outgoing.get(big.id).length)
for(const [w,h] of [[320,411],[390,687],[360,583],[568,214],[667,214],[844,284],[1366,612]]){
 const plan=slots(w,h)
 assert(plan.rows>0&&plan.rows<=5)
 for(const [i,list] of group.entries()){
  const reached=[]
  for(let start=0;start<list.length;start+=plan.rows){
   const visible=list.slice(start,start+plan.rows)
   reached.push(...visible)
   const layout=plan.rail(i,visible.length)
   for(const b of layout.boxes){
    assert(b.x-b.width/2>=0&&b.x+b.width/2<=w)
    assert(b.y-b.height/2>=0&&b.y+b.height/2<=h)
    assert(Math.abs(b.x-plan.center.x)>(b.width+plan.center.width)/2||Math.abs(b.y-plan.center.y)>(b.height+plan.center.height)/2)
   }
  }
  assert.deepEqual(reached,list)
 }
}
assert.equal(new Set(scenarios.map(s=>s.id)).size,scenarios.length)
assert.equal(scenarios.length,15)
for(const s of scenarios){
 assert.equal(s.sites.length,5);assert.equal(s.coords.length,5);assert.equal(s.wars.length,5)
 for(let a of [0,50,100])for(let alt of [true,false]){
  const final=simulate(s,alt,10,a)
  assert.equal(final.log.length,10)
  assert.deepEqual(final.log.slice(0,3),simulate(s,alt,3,a).log)
  if(s.story&&alt)assert(s.story.slice(2).includes(final.story))
 }
}
const india=scenarios.find(s=>s.id==='Q2355467')
assert.equal(db.nodes.get(india.id).y,1764)
assert.notEqual(simulate(india,true,10,50).story,simulate(india,true,10,100).story)
assert.deepEqual(simulate(india,true,0).land,[1,1,1,1,1])
console.log({nodes:db.nodes.size,core:db.core.length,edges:edges.length,steps:db.years.length,scenarios:scenarios.length,challenges:paths.length,maps:Object.keys(arrays[4]).length})

// No entry may require an unavailable record, an ambiguous year or an
// overlapping choice on the narrow investigation board.
import {canInvestigate,investigate,respond,frame,separate} from './investigations.mjs'
const playable=total.filter(canInvestigate)
assert.equal(playable.length,total.filter(n=>n.core||['w','a'].includes(n.k)).length)
for(const n of playable){
 const game=investigate(db,n)
 assert.equal(game.story.length,3,n.id)
 assert.equal(new Set(game.story.map(a=>a.node.y)).size,3,n.id)
 assert.equal(new Set(game.order).size,3)
 assert(!game.order.every((a,i)=>!i||game.order[i-1].node.y<a.node.y))
 for(const q of game.story){
  assert.equal(q.choices.length,3)
  assert.equal(new Set(q.choices.map(a=>a.name)).size,3)
  assert.equal(q.choices[q.answer],q.node)
  if(!['compare','site','a'].includes(q.kind)){
   const [a,b]=[n,q.node].sort((a,b)=>a.y-b.y)
   assert(db.outgoing.get(a.id)?.some(e=>e.to===b.id&&e.kind===q.kind))
  }
  respond(game,(q.answer+1)%3)
  assert(!q.solved&&q.misses.size===1)
  respond(game,q.answer)
  assert(q.solved)
  game.step++
 }
 for(const points of [...game.story.map(q=>q.choices),game.order.map(a=>a.node)]){
  for(const [w,h] of [[284,280],[320,240],[412,373],[890,740]]){
   const cam=frame(points,w,h)
   const pins=separate(points.map(a=>[(a.x-cam.x)*cam.z+w/2,(cam.y-a.z)*cam.z*1.12+h/2]),w,h)
   pins.forEach(({x,y},i)=>{
    assert(x>=24&&x<=w-24&&y>=24&&y<=h-24,n.id)
    assert(pins.slice(0,i).every(p=>Math.hypot(x-p.x,y-p.y)>=48),n.id)
   })
  }
 }
 const order=[0,1,2].sort((a,b)=>game.order[a].node.y-game.order[b].node.y)
 respond(game,order[2]);assert.equal(game.sorted.length,0)
 for(const i of order){respond(game,i);respond(game,i)}
 assert.deepEqual(game.sorted,order.map(i=>game.order[i]))
}
console.log({investigations:playable.length,conflicts:playable.filter(n=>n.k==='w').length})
