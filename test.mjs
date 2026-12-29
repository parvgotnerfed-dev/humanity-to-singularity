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
console.log({nodes:db.nodes.size,core:db.core.length,edges:edges.length,steps:db.years.length,scenarios:scenarios.length,challenges:paths.length,maps:Object.keys(arrays[4]).length})
