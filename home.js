const dialog=document.querySelector('dialog'), title=document.querySelector('#heading'), panel=document.querySelector('#body'),search=document.querySelector('#search')
const screens={
 menu:['Меню','', ['catalog','quiz','calc','docs','contact','orders','cart']],
 cart:['Корзина','',['catalog']],
 catalog:['Каталог'],quiz:['Подбор'],calc:['Калькулятор'],docs:['Документы'],contact:['Связаться'],orders:['Личный кабинет']
}
function openScreen(key,q='',topic=''){
 if(window.routeStore?.(key,q,topic))return
 const [heading,text,links=[]]=screens[key]
 title.textContent=heading;panel.replaceChildren()
 if(key==='cart')renderBag(panel)
 else if(text)el(panel,'p','',text)
 for(const id of key==='cart'&&bag.size?[]:links){
  action(panel,key==='menu'?'row':'pill',({quiz:'Подбор',catalog:key==='menu'?'Каталог':'Открыть каталог'})[id]||screens[id][0],()=>openScreen(id))
 }
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-go]')
 if(b)openScreen(b.dataset.go)
 if(e.target!==dialog)return
 const {left,right,top,bottom}=dialog.getBoundingClientRect()
 if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)dialog.close()
})
document.querySelector('.close').onclick=()=>dialog.close()
search.onsubmit=e=>{e.preventDefault();openScreen('catalog',search.querySelector('input').value)}
dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();dialog.close()}})
dialog.addEventListener('close',()=>search.reset())

const featured=['048','008','019','077','099'].map(id=>variants.find(x=>x.id==='V32-'+id))
const slides=document.querySelector('.slides')
let slideTimer, sampleVisible=false
function syncSlideTimer(){
 if(!slideTimer||slideTimer.playState==='finished')return
 if(sampleVisible&&!document.hidden)slideTimer.play()
 else slideTimer.pause()
}
new IntersectionObserver(([entry])=>{
 sampleVisible=entry.isIntersecting
 syncSlideTimer()
}).observe(slides.closest('.sample'))
document.addEventListener('visibilitychange',syncSlideTimer)
function showProduct(position){
 if(slideTimer){
  slideTimer.onfinish=null
  slideTimer.cancel()
 }
 const x=featured[position],card=document.querySelector('.sample')
 card.dataset.slide=position
 card.dispatchEvent(new CustomEvent('vialchange',{detail:x}))
 card.querySelector('img').src='vials/'+x.sku+'.webp'
 card.querySelector('strong').textContent=x.name
 card.querySelector('.pack').textContent=x.form+' · '+x.pack
 for(const button of card.querySelectorAll('.product,.plus'))button.dataset.go=x.id
 Array.from(slides.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===position)))
 const fill=slides.children[position].firstElementChild
 slideTimer=fill.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:5000,fill:'forwards'})
 slideTimer.onfinish=()=>showProduct((position+1)%featured.length)
 syncSlideTimer()
}
featured.forEach((x,i)=>{
 const el=document.createElement('button')
 el.setAttribute('aria-label',x.name+' '+x.pack)
 el.append(document.createElement('span'))
 el.onclick=()=>showProduct(i)
 slides.append(el)
})
showProduct(0)
