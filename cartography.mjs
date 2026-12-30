const routes=[
 [-2500,-1800,'Gulf trade',[[45.6,31.3],[47.8,30],[50.5,26.1],[55.8,26.6],[60,23],[66.8,24.7],[68.1,27.3]]],
 [-1700,-1200,'Bronze trade',[[25,35],[32.5,34.7],[35.6,35.6],[36,34],[34.4,32],[31.3,30.5]]],
 [-1200,1250,'Pacific voyaging',[[151,-5],[166,-15],[178,-18]]],
 [-1200,1350,'Pacific voyaging',[[-175,-18],[-150,-17],[-141,-9]]],
 [-1000,-146,'Phoenician routes',[[-5,36],[10,37],[14,36],[24,34],[32,34],[35.2,33.3]]],
 [-130,1650,'Silk Roads',[[28.9,41],[36,36],[44.3,33.3],[51.5,35.6],[62,37.6],[67,39.7],[75.9,39.5],[89,43],[95,40],[108.9,34.3]]],
 [-100,500,'Indian Ocean',[[29.9,31.2],[34,24],[39,16],[44,12],[55,13],[75.8,11.2],[80,6.5],[95,5]]],
 [590,1600,'Caravan routes',[[-6,33],[-5,26],[-3,16],[0,13],[-1.5,7]]],
 [700,1800,'Monsoon trade',[[39.5,-8.9],[45,-3],[52,7],[56,23],[62,20],[75.5,11],[80,6],[100,4],[104,1],[111,16],[113,22]]],
 [1492,1750,'Atlantic passage',[[-6,37],[-16,28],[-40,24],[-74.5,24],[-82,23]]],
 [1498,1870,'Cape route',[[-9,38],[-20,12],[-11,-17],[19,-35],[31,-33],[42,-18],[45,-4],[75,11]]],
 [1560,1867,'Forced Atlantic passage',[[13,-9],[-4,-12],[-38.5,-13]],true],
 [1560,1850,'Forced Atlantic passage',[[1,5],[-22,5],[-61,14],[-72,19]],true],
 [1869,2026,'Suez passage',[[-5.5,36],[12,37],[24,34],[32.4,31.3],[32.5,29.8],[38.3,20],[43.3,12.6],[52.5,12.3],[75,10],[80,5],[97,6],[104,1.3]]],
 [1935,2026,'Oil routes',[[48.8,29.2],[52,26.5],[56.4,26.5],[59.7,24],[68,11],[80,5],[96,6],[104,1.3]]],
 [1947,1948,'Partition displacement',[[77.2,28.5],[75,30],[74.3,31.5],[73,32]],true]
]
const names=[
 [31.4,35.45,'Mediterranean Sea',-10],[32,43.25,'Black Sea'],[51,42.2,'Caspian Sea',-69],[51.6,27.6,'Persian Gulf',29],[62.5,15.8,'Arabian Sea',-6],[38.2,20.2,'Red Sea',61],[88.7,15,'Bay of Bengal'],[69,-9,'Indian Ocean'],[-39,23,'Atlantic Ocean'],[-129,-11,'Pacific Ocean'],[131,28,'East China Sea'],
 [31.8,39.3,'Anatolia',-8,1],[44.1,21.1,'Arabia',11,1],[57.9,32.2,'Iranian Plateau',-8,1],[77,36.5,'Hindu Kush',-17,1],[83,28.9,'Himalayas',18,1],[27,23.4,'Sahara',0,1],[78.1,18,'Deccan',-9,1],[64.6,40.3,'Central Asia',-4,1],[51.4,36.7,'Elburz',-6,1],
 [-108,45,'North America',-10,2],[-58,-12,'South America',14,2],[19,5,'Africa',-6,2],[92,51,'Asia',0,2],[14,52,'Europe',0,2],[134,-24,'Oceania',0,2],[-142,11,'Pacific Ocean',0,2],[-32,7,'Atlantic Ocean',-8,2],[76,-21,'Indian Ocean',0,2]
]
const early=[
 [[41.3,35.8],[43.3,35.2],[44.6,34],[45.4,33.6],[46,32.9],[47.1,32.3],[47.9,30.9],[47.7,30.2],[46.6,30.2],[45,30.7],[44.7,31.4],[43.8,31.8],[43.3,33.3],[42.2,34.4],[41.6,34.8]],
 [[67.6,25],[68.2,27.5],[69.1,28.9],[70,29.8],[70.4,31.7],[72.4,32.6],[73.9,32.5],[75.4,31.9],[74.6,30.5],[73,29.5],[70.3,27.6],[69.7,26.1],[69.1,25.3],[68.7,24.5]]
]
const palette=['#f5cb84','#58decf','#b598de','#8da6fe','#71c69a','#dc9e79','#a8ba8b','#71bfde']
const imgs={}
export function loadImages(redraw){
 for(let s of ['east','atlas']){
  const img=new Image();img.decoding='async';img.onload=async()=>{try{await img.decode()}catch{}imgs[s]=img;redraw()};img.src='./assets/'+s+'.webp'
 }
}
export function rose(){
 let s='<svg viewBox="0 0 100 110" fill="none" stroke="#d0c5a7"><circle cx="50" cy="59" r="36" opacity=".55"/><circle cx="50" cy="59" r="28" opacity=".45"/>'
 for(let i=0;i<48;i++)s+='<path d="M50 23v'+(i%6?2:5)+'" transform="rotate('+i*7.5+' 50 59)" opacity=".65"/>'
 for(let i=0;i<8;i++){
  let t=i%2?38:18,w=i%2?3.4:5.5
  s+='<g transform="rotate('+45*i+' 50 59)" stroke-width=".8"><path d="M50 59V'+t+'L'+(50-w)+' 59Z" fill="#e8d1a1"/><path d="M50 59V'+t+'L'+(50+w)+' 59Z" fill="#34404a"/></g>'
 }
 return s+'<circle cx="50" cy="59" r="4" fill="#15191e"/><text fill="#e6d4ae" stroke="none" x="50" y="12" text-anchor="middle" font-family="Cinzel" font-size="14">N</text></svg>'
}
// Coordinates are immutable hundredths of a degree. Cache per polygon to
// avoid drawing whole archipelagos and overseas territories at local zoom.
const shapes=new WeakMap()
function geometry(poly){
 if(shapes.has(poly))return shapes.get(poly)
 let west=180,east=-180,north=-90,south=90
 const path=new Path2D()
 for(const ring of poly){
  let first=true
  for(const p of ring){
   const x=p[0]/100,y=p[1]/100
   west=Math.min(west,x);east=Math.max(east,x);north=Math.max(north,y);south=Math.min(south,y)
   if(first)path.moveTo(x,y);else path.lineTo(x,y)
   first=false
  }
  path.closePath()
 }
 const result={path,west,east,north,south}
 shapes.set(poly,result);return result
}
export function drawMap(env){
 let {ctx:c,w,h,cam,opts,db,known,year,lands,projection:at,current,focus,sim,frame,clear,stamps}=env
 const pad=env.pad,fullW=w+pad*2,fullH=h+pad*2
 let z=cam.z,s=z*1.12,opening=year===-3300&&!sim
 function line(coords,scale=1,path=null){
  let t=path||c
  for(let i=0;i<coords.length;i++){let p=coords[i],q=at(p[0]/scale,p[1]/scale);if(i)t.lineTo(...q);else t.moveTo(...q)}
 }
 function image(img,x1,y1,x2,y2){
  if(!img)return
  let [x,y]=at(x1,y1),[r,b]=at(x2,y2);c.drawImage(img,x,y,r-x,b-y)
 }
 c.fillStyle='#091929';c.fillRect(-pad,-pad,fullW,fullH);image(imgs.atlas,-180,90,180,-90)
 if(z>8||!imgs.atlas)image(imgs.east,7,56,103,2)
 c.save();c.fillStyle=opening?'#07152526':'#07142329';c.fillRect(-pad,-pad,fullW,fullH)
 const labels=[],blocked=env.blocked||[]
 function label(x,y,name,color,angle=0,sz=12,style='serif',spacing=1.5,priority=false){
  if(x<8||y<9||x>w-8||y>h-9)return
  c.save();c.font=style==='region'?'500 '+sz+'px Cinzel,Georgia':style==='serif'?'italic '+sz+'px Georgia':'500 '+sz+'px Inter'
  if('letterSpacing' in c)c.letterSpacing=spacing+'px'
  let r=Math.min(c.measureText(name).width/2,120)
  let ang=angle*Math.PI/180,rx=Math.abs(Math.cos(ang))*r+8,ry=Math.abs(Math.sin(ang))*r+sz*.68+2
  if(x<rx||x>w-rx||y<ry||y>h-ry||blocked.some(a=>Math.abs(a[0]-x)<a[2]+rx&&Math.abs(a[1]-y)<a[3]+ry)){c.restore();return}
  blocked.push([x,y,rx,ry]);c.textAlign='center';c.textBaseline='middle';c.shadowColor='#02121d';c.shadowBlur=5;c.fillStyle=color;c.translate(x,y);c.rotate(angle*Math.PI/180);c.fillText(name,0,0,245);c.restore()
 }
 if(!opening&&!sim&&opts.borders&&lands){
  const dx=(w/2+pad+2)/z,dy=(h/2+pad+2)/s
  const matrix=new DOMMatrix([z,0,0,-s,...at(0,0)])
  for(let a of lands){
   let [name,owner,lon,lat,rings,id]=a
   let hash=0;for(let ch of owner||name)hash=(hash*7+ch.charCodeAt(0))%997
   let col=palette[hash%8],path=new Path2D()
   let visible=false
   for(let poly of rings){
    const shape=geometry(poly)
    if(shape.east<cam.x-dx||shape.west>cam.x+dx||shape.north<cam.y-dy||shape.south>cam.y+dy)continue
    path.addPath(shape.path,matrix);visible=true
   }
   if(!visible)continue
   c.fillStyle=col+(id===focus?'72':'28');c.strokeStyle=col+(id===focus?'fb':'8a');c.lineWidth=id===focus?2:.8;c.fill(path,'evenodd');c.stroke(path)
   let [px,py]=at(lon,lat)
   if(px>0&&px<w&&py>0&&py<h)labels.push([px,py,name,'#f0ecd8c7',0,11,'sans',.45])
   env.features.push([path,id])
  }
 }
 if(opening){
  early.forEach((pts,i)=>{
   let cl=i?'#59e4d2':'#ffc668',center=at(i?71.7:45.2,i?29.5:32.4)
   let g=c.createRadialGradient(...center,0,...center,7*z)
   g.addColorStop(0,cl+'62');g.addColorStop(1,cl+'00');c.fillStyle=g;c.fillRect(center[0]-z*7,center[1]-z*7,z*14,z*14)
   if(opts.borders){c.beginPath();line(pts);c.closePath();c.strokeStyle=cl+'b5';c.lineWidth=1.1;c.fillStyle=cl+'1d';c.shadowColor=cl;c.shadowBlur=6;c.stroke();c.fill();c.shadowBlur=0}
  })
 }
 if(sim){
  const {scene,results}=sim,pts=scene.coords
  for(let i=0;i<pts.length;i++){
   let p=at(...pts[i]),col=results.land[i]?'#f78c76':'#66e7d2',r=Math.min(105,z*(i?1.55:2.15))
   c.fillStyle=col+'24';c.strokeStyle=col+'aa';c.lineWidth=1.5;c.beginPath();c.arc(...p,r,0,2*Math.PI);c.fill();c.stroke()
   if(i){c.beginPath();c.moveTo(...at(...pts[i-1]));c.lineTo(...p);c.setLineDash([3,6]);c.stroke();c.setLineDash([])}
  }
 }
 if(opts.grid){
  let unit=z<7?30:z<19?10:z<44?5:2
  c.lineWidth=.7;c.strokeStyle='#adcfdf1b';c.beginPath()
  for(let x=-180;x<=180;x+=unit){let [px]=at(x,0);c.moveTo(px,-pad);c.lineTo(px,h+pad)}
  for(let y=-90;y<=90;y+=unit){let py=at(0,y)[1];c.moveTo(-pad,py);c.lineTo(w+pad,py)}
  c.stroke()
  c.strokeStyle='#c0d6da48';c.lineWidth=1;c.beginPath()
  for(let x=Math.ceil(Math.max(-180,cam.x-w/2/z)/unit)*unit;x<=Math.min(180,cam.x+w/2/z);x+=unit)for(let y=Math.ceil(Math.max(-90,cam.y-h/2/s)/unit)*unit;y<=Math.min(90,cam.y+h/2/s);y+=unit){
   let [px,py]=at(x,y);if(px<0||px>w||py<0||py>h)continue
   c.moveTo(px-2.5,py);c.lineTo(px+2.5,py);c.moveTo(px,py-2.5);c.lineTo(px,py+2.5)
  }c.stroke()
 }
 if(!clear&&!sim){
  const fog=env.fog,fc=fog.getContext('2d')
  if(fog.width!==fullW||fog.height!==fullH){fog.width=fullW;fog.height=fullH}
  fc.setTransform(1,0,0,1,pad,pad)
  fc.clearRect(-pad,-pad,fullW,fullH);fc.fillStyle='#0311255a';fc.fillRect(-pad,-pad,fullW,fullH)
  fc.globalCompositeOperation='destination-out'
  function reveal(p,full){
   let [x,y]=at(p.x,p.z),r=Math.max(48,Math.min(530,(full?15:opening?12:7)*z))
   if(x<-r||x>w+r||y<-r||y>h+r)return
   let g=fc.createRadialGradient(x,y,r*.1,x,y,r)
   g.addColorStop(0,full?'#000':'#000d');g.addColorStop(.52,full?'#000e':'#0007');g.addColorStop(1,'#0000');fc.fillStyle=g;fc.fillRect(x-r,y-r,2*r,2*r)
  }
  for(let p of current)reveal(p,false)
  for(let p of known)if(p&&p.y<=year)reveal(p,true)
  fc.globalCompositeOperation='source-over';c.drawImage(fog,-pad,-pad)
 }
 if(opts.names&&!sim){
  for(let n of names){
   let [x,y,name,angle=0,k]=n
   if((k===2&&z>8)||(k!==2&&z<=8)||k===1&&(!opening||z<13))continue
   if(opening&&name==='Persian Gulf'&&z<24)continue
   if(name==='Caspian Sea'&&at(x,y)[1]<88)continue
   label(...at(x,y),name,k?'#d6d9d38c':'#9fc9dcba',angle,k?Math.min(17,10+z*.12):Math.min(22,13+z*.16),k?'region':'serif',k?3:1.6)
  }
  for(let l of labels)label(...l)
 }
 if(!sim&&opts.routes)for(let [a,b,title,route,migration] of routes)if(year>=a&&year<=b){
  let col=migration?'#e5a694':'#7ec8ff'
  c.beginPath();line(route);c.strokeStyle=col;c.lineWidth=1.45;c.setLineDash([5,5]);c.shadowBlur=5;c.shadowColor=col;c.stroke();c.shadowBlur=0;c.setLineDash([])
  if(z>7){let q=route[route.length>>1];label(...at(q[0],q[1]-.85),title,col,0,11,'sans',.4)}
  if(opts.motion)env.routes.push({route,col})
 }
 c.restore()
}
