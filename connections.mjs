import {fmt,threads,colors,types,traverse} from './engine.mjs?v=2'

// Fixed slots put every visible edge on a real pair of records. Long branches
// stay in the index until requested. No camera, physics or per-frame layout.
const dashed=e=>'hlaf'.includes(e.kind)
export function neighborhood(db,id,filter){
 const g=traverse(db,id,1,'both',filter,Infinity)
 return [-1,1].map(side=>g.edges.filter(e=>side<0?e.to===id:e.from===id)
  .map(e=>({node:db.nodes.get(side<0?e.from:e.to),e}))
  .sort((a,b)=>Number(!!b.node.core)-Number(!!a.node.core)||a.node.y-b.node.y))
}
export function slots(w,h){
 const vertical=w<570&&h>w
 const mid=vertical?Math.min(112,h*.21):Math.min(208,h-28)
 const room=vertical?(h-mid)/2-58:h-52
 const rows=Math.max(1,Math.min(5,Math.floor((room+6)/69)))
 const gap=room<165?6:10
 const height=Math.max(42,Math.min(90,Math.floor((room-gap*(rows-1))/rows)))
 const spread=Math.min(1120,w),inset=(w-spread)/2
 const width=vertical?Math.min(w-48,375):Math.min(295,Math.floor(spread*.307))
 const centerWidth=vertical?Math.min(w-82,325):Math.min(260,Math.floor(spread*.245))
 const margin=Math.min(28,spread*.025)
 const center={x:w/2,y:h/2,width:centerWidth,height:mid}
 function rail(i,count){
  let dir=i?1:-1,x=vertical?w/2:w/2+dir*(w/2-inset-margin-width/2)
  let y=vertical?h/2+dir*(mid/2+18+(h/2-mid/2-58)/2):h/2+15
  const boxes=Array.from({length:count},(_,j)=>({x,y:y+(j-(count-1)/2)*(height+gap),width,height}))
  return {boxes,x,head:vertical&&i?h-21:21,y}
 }
 return {vertical,rows,center,rail}
}
const style=({x,y,width,height})=>'left:'+x+'px;top:'+y+'px;width:'+width+'px;height:'+height+'px;'
function wire(i,a,b,e,vertical){
 let start=i?a:b,end=i?b:a
 let x=start.x,y=start.y,u=end.x,v=end.y
 if(vertical){
  // Bend around the stack, so a line never crosses another entry.
  const dir=i?1:-1
  x=i?a.x+a.width/2:b.x-b.width/2
  u=i?b.x+b.width/2:a.x-a.width/2
  const t=(i?Math.max(x,u):Math.min(x,u))+dir*23
  return path('M'+x+' '+y+' C'+t+' '+y+' '+t+' '+v+' '+u+' '+v,dir)
 }
 x+=start.width/2;u-=end.width/2
 const t=(x+u)/2
 return path('M'+x+' '+y+' C'+t+' '+y+' '+t+' '+v+' '+u+' '+v,-1)
 function path(d,dir){
  const color=colors[e.kind]
  return '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="1.6" '+(dashed(e)?'stroke-dasharray="4 5"':'')+'/>'+(dashed(e)?'':'<path d="M'+u+' '+v+'l'+dir*7+' -4v8z" fill="'+color+'"/>')
 }
}
export function board({w,h,rails,pages,n,canBack,available,btn,ico,esc,keys,tint}){
 const {vertical,rows,center,rail}=slots(w,h)
 let lines='',html=''
 const title=v=>'<strong>'+esc(v.name)+'</strong>'
 const year=v=>'<span class="when">'+ico(keys[v.k])+fmt(v.y)+(available(v)?'':ico('Lock'))+'</span>'
 rails.forEach((list,i)=>{
  const max=Math.ceil(list.length/rows)-1
  pages[i]=Math.max(0,Math.min(max,pages[i]))
  const first=pages[i]*rows,show=list.slice(first,first+rows)
  const {boxes,x,y,head}=rail(i,show.length)
  const label=i?'Outgoing':'Incoming'
  const page=(delta,icon)=>btn('rail',icon,(delta<0?'Previous ':'Next ')+label.toLowerCase()+' connections','stepper','','data-id="'+i+','+delta+'" '+(pages[i]+delta<0||pages[i]+delta>max?'disabled':''))
  let count=max>0?(first+1)+'–'+(first+show.length)+' / '+list.length:list.length
  html+='<div class="railhead" style="top:'+head+'px;left:'+x+'px" data-side="'+i+'">'+(max>0?page(-1,'ChevronLeft'):'')+'<span>'+label+' <b>'+count+'</b></span>'+(max>0?page(1,'ChevronRight'):'')+'</div>'
  if(!show.length)html+='<div class="emptyrail" style="left:'+x+'px;top:'+y+'px">No '+label.toLowerCase()+' connections</div>'
  show.forEach(({node:v,e},j)=>{
   lines+=wire(i,center,boxes[j],e,vertical)
   html+='<button class="relativeNode" data-do="follow" data-side="'+i+'" data-id="'+esc(v.id)+'" title="'+esc(v.name)+'" style="'+style(boxes[j])+'--c:'+colors[e.kind]+'">'+
    '<span class="meta">'+year(v)+'<span class="relationship">'+threads[e.kind]+'</span></span>'+title(v)+'</button>'
  })
 })
 const summary=n.name+' · '+types[n.k]+' · '+fmt(n.y)
 html+='<button class="centralNode" data-do="read" aria-label="Read '+esc(summary)+'" style="'+style(center)+'--c:'+tint[n.k]+'">'+year(n)+title(n)+'<span class="openStory">Read entry '+ico('ChevronRight')+'</span></button>'
 if(canBack)html+=btn('rewind','ArrowLeft','Previous focus','rewind','Back','style="left:'+center.x+'px;top:'+(vertical?center.y+center.height/2-15:21)+'px"')
 return '<svg class="wires" aria-hidden="true">'+lines+'</svg>'+html
}
