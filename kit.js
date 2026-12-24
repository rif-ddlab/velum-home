import * as T from './vendor/three.module.min.js'

const host=document.querySelector('.kit')
const group=(parent,x=0,y=0,z=0)=>{
 const g=new T.Group()
 parent.add(g)
 g.position.set(x,y,z)
 return g
}
function mesh(parent,geometry,material,x,y,z){
 const m=new T.Mesh(geometry,material)
 m.position.set(x,y,z)
 m.castShadow=m.receiveShadow=true
 parent.add(m)
 return m
}
function finish(color,metalness=0,roughness=.5,options={}){
 return new T.MeshStandardMaterial({color,metalness,roughness,...options})
}
function cylinder(parent,mat,x,length,radius,end=radius,y=0,z=0){
 const m=mesh(parent,new T.CylinderGeometry(end,radius,length,64),mat,x,y,z)
 m.rotation.z=-Math.PI/2
 return m
}
function outline(w,d,r,x=0,z=0){
 const a=x-w/2,b=x+w/2,c=-z-d/2,e=-z+d/2
 const s=new T.Shape()
 s.moveTo(a+r,c);s.lineTo(b-r,c);s.quadraticCurveTo(b,c,b,c+r)
 s.lineTo(b,e-r);s.quadraticCurveTo(b,e,b-r,e)
 s.lineTo(a+r,e);s.quadraticCurveTo(a,e,a,e-r)
 s.lineTo(a,c+r);s.quadraticCurveTo(a,c,a+r,c)
 return s
}
function slab(parent,mat,w,d,r,base,h,bevel,holes=[]){
 const shape=outline(w,d,r)
 shape.holes=holes
 const geo=new T.ExtrudeGeometry(shape,{depth:h,bevelThickness:bevel,bevelSize:bevel,bevelSegments:5,curveSegments:12})
 geo.rotateX(-Math.PI/2)
 return mesh(parent,geo,mat,0,base,0)
}
function texture(w,h,draw){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 draw(canvas.getContext('2d'))
 const t=new T.CanvasTexture(canvas)
 t.colorSpace=T.SRGBColorSpace
 return t
}
function label(parent,x,width,radius,map){
 const g=new T.PlaneGeometry(width,1,1,28)
 const pos=g.attributes.position
 for(let i=0;i<pos.count;i++){
  const angle=.81+pos.getY(i)*1.47
  pos.setXYZ(i,pos.getX(i),radius*Math.sin(angle),radius*Math.cos(angle))
 }
 g.computeVertexNormals()
 const decal=mesh(parent,g,new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide}),x,0,0)
 decal.castShadow=false
}
// Turn a cross-section around the long axis, including rolled edges.
function turned(parent,material,profile){
 const geo=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),80)
 const obj=mesh(parent,geo,material,0,0,0)
 obj.rotation.z=-Math.PI/2
 return obj
}
function band(parent,material,x,w,r,b=.02){
 const a=x-w/2,d=x+w/2
 return turned(parent,material,[[a,0],[a,r-b],[a+b*.3,r-b*.3],[a+b,r],[d-b,r],[d-b*.3,r-b*.3],[d,r-b],[d,0]])
}
function grain(scale){
 const t=texture(256,256,c=>{
  const pixels=c.createImageData(256,256)
  for(let i=0;i<pixels.data.length;i+=4){
   const value=100+Math.random()*110
   pixels.data.set([value,value,value,255],i)
  }
  c.putImageData(pixels,0,0)
 })
 t.colorSpace=T.NoColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.repeat.set(scale,scale)
 return t
}
// Soft contact shadows follow each part as it leaves its recess.
function contact(parent,w,d,x,y,z,blur,color){
 const map=texture(512,256,c=>{
  c.filter='blur('+blur+'px)'
  c.fillStyle=color;c.beginPath();c.roundRect(51,48,410,160,40);c.fill()
 })
 const m=mesh(parent,new T.PlaneGeometry(w*1.25,d*1.6),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),x,y,z)
 m.rotation.x=-Math.PI/2
 m.castShadow=m.receiveShadow=false
 return m
}
function pocket(x,z,lid){
 const shape=new T.Shape()
 const coords=[[-.8,-.19],[-.47,-.22],[-.23,-.36],[.66,-.37],[.79,-.23],[.79,.23],[.64,.37],[-.23,.36],[-.47,.22],[-.8,.19]]
 for(const [i,[u,v]] of coords.entries()){
  const a=x+u*.98-v*.18,b=-z+(v*.98+u*.18)*(lid?-1:1)
  if(i)shape.lineTo(a,b)
  else shape.moveTo(a,b)
 }
 shape.closePath()
 return shape
}
async function build(){
 const canvas=document.createElement('canvas')
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(18,1,.1,80)
 const root=group(scene),model=group(root,0,-1.07,.6)
 const env=texture(768,384,c=>{
  const gradient=c.createLinearGradient(0,0,0,384)
  ;['#fff','#99919c','#fff','#28232f','#eee8f0','#45404c','#c7b9c9'].forEach((v,i)=>gradient.addColorStop(i/6,v))
  c.fillStyle=gradient;c.fillRect(0,0,768,384)
  for(const x of [25,240,430,635]){
   c.fillStyle='#24212a';c.fillRect(x-14,0,14,384)
   c.fillStyle='#fff';c.fillRect(x,32,42,320)
  }
 })
 env.mapping=T.EquirectangularReflectionMapping
 scene.environment=env
 const lamp=new T.DirectionalLight(0xfffaff,1.58)
 lamp.position.set(-4,10,5);lamp.castShadow=true
 Object.assign(lamp.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:.1,far:26})
 lamp.shadow.mapSize.set(1024,1024);lamp.shadow.normalBias=.018;lamp.shadow.bias=-.0002
 const rim=new T.DirectionalLight(0xffe6ff,1.04)
 rim.position.set(3,5,-6)
 scene.add(lamp,rim,new T.HemisphereLight(0xfffaff,0xdac6d5,.55))
 const plum=finish(0x4d253f,.44,.42,{bumpMap:grain(.87),bumpScale:.042}),silk=finish(0x642e53,.8,.25,{bumpMap:grain(3),bumpScale:.009})
 const foam=finish(0xd3cfd5,0,.77,{bumpMap:grain(.75),bumpScale:.023,vertexColors:true}),recess=finish(0xc8c3cc,0,.93)
 const steel=finish(0xede7df,.94,.25),black=finish(0x1e1b23,.36,.33)
 const spaces=[[8.95,1.03,0,.68],[3.52,.88,2.68,-.68],...[-3.52,-1.8,-.08].map(x=>[1.64,.85,x,-.68])]
 function shell(parent,lid){
  const depth=lid ? .53 : .82
  slab(parent,plum,9.78,3.3,.79,-depth,depth-.12,.105)
  slab(parent,recess,9.5,3.05,.69,-.095,.09,.024)
  const holes=spaces.map(([w,d,x,z],i)=>i<2?outline(w,d,.27,x,lid?-z:z):pocket(x,lid?-z:z,lid))
  const depthInside=lid ? .15 : .24
  slab(parent,plum,9.76,3.28,.78,-.09,depthInside+.04,.05,[outline(9.56,3.11,.7)])
  const insert=slab(parent,foam,9.45,3,.68,.015,depthInside,.048,holes)
  const pos=insert.geometry.attributes.position
  const colors=[]
  for(let i=0;i<pos.count;i++){
   const k=T.MathUtils.smoothstep(pos.getY(i),0,depthInside+.065)
   const light=.21+.79*k
   colors.push(light,light,light)
  }
  insert.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  // Occlusion at the base of each molded opening.
  for(const [w,d,x,z] of spaces){
   const m=contact(parent,w,d,x+.055,.032,(lid?-z:z)-.1,20,'#29182c')
   m.material.opacity=lid ? .19 : .38
  }
 }
 shell(model,false)
 const hinge=group(model,0,.15,-1.8)
 const lid=group(hinge,0,0,-1.74)
 hinge.rotation.x=1.13
 shell(lid,true)
 cylinder(model,plum,0,8,.175,.175,.28,-1.69)
 const pivot=group(model,0,.32,-1.68)
 band(pivot,steel,0,4.55,.195,.038)
 for(const x of [-3.15,-2.32,2.32,3.15])band(pivot,black,x,.035,.18,.009)
 const parts=[]
 function part(name,x,y,z){
  const g=group(model,x,y,z)
  g.userData={name,base:y,lift:0}
  parts.push(g)
  return g
 }
 const pen=part('Многоразовая ручка',0,.47,.68)
 cylinder(pen,silk,.27,8.05,.423)
 band(pen,silk,4.32,.19,.416,.065)
 band(pen,steel,.48,.45,.439,.032)
 for(const x of [.25,.71,4.1])cylinder(pen,black,x,.025,.427)
 band(pen,black,-4.04,.71,.402,.055)
 band(pen,steel,-3.73,.045,.406,.011)
 for(let i=0;i<36;i++){
  const a=i*Math.PI/18
  cylinder(pen,black,-4.05,.52,.025,.025,.4*Math.sin(a),.4*Math.cos(a))
 }
 const logo=new Image()
 logo.src='velum.svg'
 await logo.decode()
 label(pen,2.41,2.04,.428,texture(768,256,c=>{
  c.drawImage(logo,0,0,768,256);c.globalCompositeOperation='source-in';c.fillStyle='#fff';c.fillRect(0,0,768,256)
 }))
 label(pen,-2.68,1.98,.427,texture(640,224,c=>{
  const grad=c.createLinearGradient(0,0,0,224)
  ;['#1b1119','#4f3046','#140e16','#281721'].forEach((col,i)=>grad.addColorStop(i/3,col))
  c.fillStyle=grad;c.beginPath();c.roundRect(0,8,635,210,[8,105,105,8]);c.fill()
 }))
 label(pen,-3.21,.64,.432,texture(256,224,c=>{
  c.fillStyle='#1b1620';c.fillRect(0,0,256,224)
  c.fillStyle='#f9f7f1';c.fillRect(12,18,232,188)
  c.fillStyle='#241e23';c.font='bold 92px Arial';c.fillText('0.50',34,143)
 }))
 const cart=part('Картридж',2.68,.388,-.68)
 cylinder(cart,finish(0x0044e4,.42,.14),0,2.85,.313)
 cylinder(cart,finish(0x009bff,.47,.085,{transparent:true,opacity:.39,depthWrite:false}),0,2.97,.35)
 for(const side of [-1,1]){
  band(cart,steel,side*1.52,.29,.327,.055)
  band(cart,steel,side*1.39,.06,.345,.015)
  band(cart,black,side*1.61,.024,.329,.006)
  cylinder(cart,black,side*1.675,.03,.286)
  cylinder(cart,finish(0x123469,.52,.22),side*1.36,.06,.36)
 }
 const glass=finish(0xb6c4d2,.6,.095,{transparent:true,opacity:.48,depthWrite:false})
 const core=finish(0x26a6c5,.3,.22),cap=finish(0xb583c4,.18,.34)
 for(const [i,x] of [-3.52,-1.8,-.08].entries()){
  const needle=part('Игла '+(i+1),x,.407,-.68)
  needle.rotation.y=.17
  cylinder(needle,glass,-.19,1.06,.165,.33)
  cylinder(needle,glass,.44,.49,.33)
  cylinder(needle,core,.08,.66,.095,.21)
  cylinder(needle,steel,-.44,.45,.022)
  band(needle,steel,-.7,.06,.167,.022)
  band(needle,glass,.22,.07,.35)
  band(needle,glass,-.51,.045,.216,.012)
  band(needle,steel,.593,.065,.334,.012)
  band(needle,core,.08,.055,.23,.012)
  cylinder(needle,cap,.66,.095,.34)
  const seal=group(needle,.42,.31,0)
  slab(seal,cap,.49,.4,.12,0,.015,.025)
 }
 contact(model,10.22,3.62,.12,-.94,.11,22,'#271424a0')
 contact(model,9.8,3.48,.04,-.936,.03,6,'#220f21db')
 for(const [i,p] of parts.entries()){
  const [w,d,x,z]=spaces[i]
  p.userData.contact=contact(model,w,d,x+.04,.312,z+.045,12,'#201221')
  if(i>1)p.userData.contact.rotation.order='YXZ'
  if(i>1)p.userData.contact.rotation.y=.17
 }
 setup(canvas,renderer,camera,scene,root,parts)
}

function setup(canvas,renderer,camera,scene,root,parts){
 const ray=new T.Raycaster(),pointer=new T.Vector2()
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const markers=document.createElement('div')
 markers.className='kit-markers'
 const tag=document.createElement('output')
 tag.id='kit-part'
 tag.hidden=true
 const pins=parts.map(part=>{
  const pin=document.createElement('button')
  pin.type='button'
  pin.setAttribute('aria-label',part.userData.name)
  pin.setAttribute('aria-controls',tag.id)
  pin.onclick=()=>select(part)
  markers.append(pin)
  return pin
 })
 markers.append(tag)
 let yaw=-.11,elevation=.89,selected=null,drag=null,frame=0,last=0,visible=true
 function select(part){
  selected=part===selected?null:part
  pins.forEach((pin,i)=>pin.setAttribute('aria-expanded',String(parts[i]===selected)))
  tag.hidden=!selected
  tag.textContent=selected ? (parts.indexOf(selected)>=2?'Игла для ручки':selected.userData.name) : ''
  request()
 }
 const point=new T.Vector3()
 function placePins(){
  const w=host.clientWidth,h=host.clientHeight
  const diameter=pins[0].offsetWidth
  const used=[]
  // Project local anchors after the model's rotation and lift have been applied.
  for(const [i,part] of parts.entries()){
   const pin=pins[i]
   point.set(i===0?-.9:0,0,0).applyMatrix4(part.matrixWorld).project(camera)
   const x=(1+point.x)*w/2,y=(1-point.y)*h/2
   pin.style.left=x+'px'
   pin.style.top=y+'px'
   if(part===selected)used.unshift({x,y,pin})
   else used.push({x,y,pin})
  }
  if(selected){
   const {x,y}=used[0]
   const edge=tag.offsetWidth/2+6
   const gap=diameter/2+8
   const below=(selected===parts[0]&&y+gap+tag.offsetHeight<h-5)||y<gap+tag.offsetHeight+5
   tag.style.left=Math.max(edge,Math.min(w-edge,x))+'px'
   tag.style.top=(below?y+gap+tag.offsetHeight:y-gap)+'px'
  }
  const placed=[]
  for(const item of used){
   const overlap=placed.some(other=>Math.hypot(item.x-other.x,item.y-other.y)<diameter-1)
   item.pin.style.visibility=overlap?'hidden':'visible'
   if(!overlap)placed.push(item)
  }
 }
 function request(){
  if(visible&&!frame)frame=requestAnimationFrame(draw)
 }
 function draw(now){
  frame=0
  const dt=Math.min(.05,(now-last)/1000);last=now
  let moving=false
  for(const p of parts){
   const u=p.userData,target=Number(selected===p)
   u.lift+=(target-u.lift)*(reduced.matches?1:1-Math.exp(-13*dt))
   if(Math.abs(target-u.lift)<.002)u.lift=target
   else moving=true
   u.contact.material.opacity=.34*(1-u.lift)
   p.position.y=u.base+u.lift*(p===parts[0] ? .91 : 1.28)
   p.rotation.z=u.lift*(p===parts[0] ? .055 : .135)
  }
  root.rotation.y=yaw
  camera.position.set(0,27*Math.sin(elevation),27*Math.cos(elevation))
  camera.lookAt(0,0,0)
  const aspect=canvas.clientWidth/canvas.clientHeight
  // Project the corners of both shells to keep the lid inside the frame.
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  const bounds=[[-2,2.4],[-1,-1.25],[2.45,-2.6],[2,-3.3]]
  let half=5.65/aspect
  for(const [y,z] of bounds)for(const x of [-4.92,4.92]){
   const depth=z*cos-x*sin
   const scale=27/(27-y*Math.sin(elevation)-depth*Math.cos(elevation))
   const vertical=Math.abs(y*Math.cos(elevation)-depth*Math.sin(elevation))
   half=Math.max(half,vertical*scale+.12,(Math.abs(x*cos+z*sin)*scale+.12)/aspect)
  }
  camera.aspect=aspect
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(half/27))
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
  placePins()
  if(moving)request()
 }
 function pick(e){
  const rect=canvas.getBoundingClientRect()
  pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
  ray.setFromCamera(pointer,camera)
  const hit=ray.intersectObject(root,true).find(h=>h.object.geometry.type!=='PlaneGeometry')
  if(!hit)return null
  let p=hit.object
  while(p&&!parts.includes(p))p=p.parent
  return p
 }
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,yaw,elevation}
 }
 canvas.onpointermove=e=>{
  if(!drag){canvas.style.cursor=pick(e)?'pointer':'grab';return}
  if(e.pointerId!==drag.id)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved&&Math.hypot(dx,dy)<5)return
  drag.moved=true;canvas.style.cursor='grabbing'
  yaw=drag.yaw+dx*5/canvas.clientWidth
  elevation=T.MathUtils.clamp(drag.elevation+dy*.006,.45,1.42)
  request()
 }
 canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return
  if(!drag.moved)select(pick(e))
  drag=null;canvas.style.cursor='grab'
 }
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null}
 canvas.onkeydown=e=>{
  if(e.key==='Escape'){select(null);return}
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault()
  yaw+=({ArrowLeft:-.2,ArrowRight:.2}[e.key]||0)
  elevation=T.MathUtils.clamp(elevation+({ArrowUp:.1,ArrowDown:-.1}[e.key]||0),.45,1.42)
  request()
 }
 canvas.tabIndex=0
 canvas.setAttribute('aria-label','Комплект VELUM в 3D. Вращайте стрелками, выбирайте детали кнопками на модели.')
 host.append(canvas,markers)
 markers.onkeydown=e=>{if(e.key==="Escape")select(null)}
 function resize(){
  const ratio=Math.min(2,devicePixelRatio)
  renderer.setSize(host.clientWidth*ratio,host.clientHeight*ratio,false)
  request()
 }
 function ready(on){
  host.classList.toggle('has-model',on)
  if(!on)select(null)
 }
 resize()
 cancelAnimationFrame(frame)
 draw(performance.now())
 select(null)
 ready(true)
 canvas.addEventListener('webglcontextlost',()=>ready(false))
 canvas.addEventListener('webglcontextrestored',()=>{ready(true);request()})
 new ResizeObserver(resize).observe(host)
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(host)
}
const observer=new IntersectionObserver(([entry])=>{
 if(!entry.isIntersecting)return
 observer.disconnect()
 build().catch(error=>console.warn('VELUM kit',error.message))
},{rootMargin:'450px'})
observer.observe(host)
