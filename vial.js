import * as T from './vendor/three.module.min.js'

const card=document.querySelector('.sample')
const view=card.querySelector('.vial-view')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const palette={
 BC10:['#784F69','#653950','#E7D7E2'],
 '5AM':['#5B978C','#32695D','#CFE7DF'],
 ADA5:['#557DA6','#385B81','#D3E2F1'],
 DS2:['#9181B5','#68548C','#E1DCF1'],
 CU50:['#CC8890','#964E59','#F6DBCF']
}
function surface(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c.getContext('2d')
}
async function mount(){
 const canvas=view.querySelector('canvas')
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 const showcase=!!view.closest('.showcase')
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.25,1.25,1.25,-1.25,.1,30)
 camera.position.set(0,1.45,9);camera.lookAt(0,0,0)
 if(showcase)camera.rotateZ(T.MathUtils.degToRad(14))
 const body=new T.Group()
 scene.add(body)
 // Studio softboxes reflected in the glass, crimp and lacquered cap.
 const studio=surface(1024,512)
 const light=studio.createLinearGradient(0,0,1024,0)
 ;['#77727b','#fff','#282429','#e7e5df','#fff','#252327','#77727b'].forEach((value,i)=>light.addColorStop(i/6,value))
 studio.fillStyle=light;studio.fillRect(0,0,1024,512)
 for(const x of [22,240,470,760,962]){
  studio.fillStyle='#242128';studio.fillRect(x-13,0,12,512)
  studio.fillStyle='#fff';studio.fillRect(x,36,32,390)
 }
 const environment=new T.CanvasTexture(studio.canvas)
 environment.mapping=T.EquirectangularReflectionMapping
 environment.colorSpace=T.SRGBColorSpace
 scene.environment=environment
 const lamp=new T.DirectionalLight(0xfffaf3,1.5)
 lamp.position.set(-4,6,5);scene.add(lamp,new T.HemisphereLight(0xffffff,0xcdc0cb,1.05))
 const rim=new T.DirectionalLight(0xffffff,1.3);rim.position.set(4,2,-3);scene.add(rim)
 const metal=new T.MeshStandardMaterial({color:0xe8e5e3,metalness:.93,roughness:.21})
 const stopper=new T.MeshStandardMaterial({color:0x484148,roughness:.65})
 const cap=new T.MeshStandardMaterial({metalness:.33,roughness:.31})
 const glass=new T.MeshPhysicalMaterial({color:0xf7f6ff,metalness:.42,roughness:.08,transparent:true,opacity:.67,clearcoat:1,side:T.DoubleSide})
 const glint=new T.MeshStandardMaterial({color:0xbdb9be,metalness:.94,roughness:.09})
 function lathe(profile,material){
  const m=new T.Mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),96),material)
  body.add(m)
 }
 lathe([[0,-1.04],[.37,-1.04],[.425,-1.027],[.455,-.99],[.462,-.94],[.462,.42],[.455,.49],[.43,.54],[.32,.61],[.302,.65],[.302,.81],[0,.81]],glass)
 lathe([[0,-.96],[.41,-.96],[.42,-.9],[.414,-.74],[0,-.74]],new T.MeshStandardMaterial({color:0xf7f5ec,roughness:.75}))
 lathe([[.39,-1.039],[.438,-1.02],[.457,-.994],[.46,-.97]],glint)
 lathe([[.30,.64],[.333,.665],[.333,.688],[.304,.706]],glint)
 lathe([[0,.53],[.232,.53],[.253,.7],[.378,.73],[.378,.775],[0,.775]],stopper)
 lathe([[.29,.715],[.368,.716],[.385,.736],[.386,.906],[.36,.925],[0,.925]],metal)
 lathe([[0,.886],[.409,.886],[.422,.91],[.422,1.039],[.412,1.068],[.385,1.083],[.34,1.085],[.316,1.075],[0,1.075]],cap)
 const labelScale=showcase && renderer.capabilities.maxTextureSize>=3072 ? 2 : 1
 const ctx=surface(1536*labelScale,640*labelScale),map=new T.CanvasTexture(ctx.canvas)
 ctx.scale(labelScale,labelScale)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 const label=new T.Mesh(new T.CylinderGeometry(.466,.466,1.22,96,1,true,Math.PI),new T.MeshStandardMaterial({map,roughness:.59}))
 label.position.y=-.23;body.add(label)
 const logo=new Image();logo.src='velum.svg'
 await Promise.all([logo.decode(),document.fonts.load('700 72px M')])
 let frame=0,visible=false,yaw=0,tilt=0,goal=0,pitch=0
 function paint(){
  frame=0
  if(!visible||document.hidden)return
  const w=view.clientWidth,h=view.clientHeight
  if(!w||!h)return
  // Render at physical pixel density with modest supersampling for label text.
  const density=Math.min(Math.max(2,window.devicePixelRatio*1.35),1024/Math.max(w,h))
  const width=Math.round(w*density),height=Math.round(h*density)
  if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
  const aspect=w/h
  camera.left=-1.25*aspect;camera.right=1.25*aspect;camera.updateProjectionMatrix()
  yaw+=(goal-yaw)*.13;tilt+=(pitch-tilt)*.13
  body.rotation.set(tilt,yaw,-.035+.08*yaw,'ZXY')
  renderer.render(scene,camera)
  view.classList.add('ready')
  if(Math.abs(yaw-goal)+Math.abs(tilt-pitch)>.001)request()
 }
 function request(){if(!frame)frame=requestAnimationFrame(paint)}
 function select(item,animate){
  const [color,badge,bg]=palette[item.sku]
  view.style.setProperty('--vial-bg',bg);cap.color.set(color)
  ctx.fillStyle='#faf9f7';ctx.fillRect(0,0,1536,640)
  ctx.textAlign='center';ctx.fillStyle='#19191b';ctx.font='700 75px M'
  ctx.fillText(item.name,695,183,322)
  ctx.fillStyle=badge;ctx.beginPath();ctx.roundRect(557,225,249,110,24);ctx.fill()
  ctx.fillStyle='white';ctx.font='700 69px M';ctx.fillText(item.pack.replace('мг','mg'),681,304,213)
  ctx.save();ctx.translate(939,313);ctx.rotate(-Math.PI/2);ctx.drawImage(logo,-249,-83,498,166);ctx.restore()
  ctx.fillStyle='#343233';ctx.font='700 27px M';ctx.fillText('FOR RESEARCH',680,495);ctx.fillText('USE ONLY',680,530)
  map.needsUpdate=true
  if(animate&&!reduced.matches)yaw=-1.9
  request()
 }
 card.addEventListener('vialchange',e=>select(e.detail,true))
 window.addEventListener('pointermove',e=>{
  if(reduced.matches||e.pointerType==='touch')return
  goal=(e.clientX/window.innerWidth-.5)*1.4
  pitch=(e.clientY/window.innerHeight-.5)*.52
  request()
 },{passive:true,capture:true})
 function centerVial(){goal=pitch=0;request()}
 document.documentElement.addEventListener('pointerleave',centerVial)
 window.addEventListener('blur',centerVial)
 canvas.addEventListener('webglcontextlost',()=>view.classList.remove('ready'))
 canvas.addEventListener('webglcontextrestored',request)
 document.addEventListener('visibilitychange',request)
 window.addEventListener('resize',request)
 new ResizeObserver(request).observe(view)
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(view)
 select(featured[Number(card.dataset.slide)],false)
}
const watcher=new IntersectionObserver(([entry])=>{
 if(!entry.isIntersecting)return
 watcher.disconnect()
 mount().catch(err=>console.warn('VELUM 3D',err.message))
})
watcher.observe(view)
