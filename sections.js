const $=s=>document.querySelector(s)
const rail=$('#rail'), mobile=matchMedia('(max-width:739px)')
const names=['Semaglutide','GHK-Cu','MOTS-c','BPC-157','Adamax','DSIP','5-Amino-1MQ','AICAR']
const picks=['SM10','CU50','MS10','BC10','ADA5','DS2','5AM','AR50'].map((sku,i)=>{
 const active=variants.find(x=>x.sku===sku)
 const options=variants.filter(x=>x.name===active.name&&x.form===active.form).sort((a,b)=>parseInt(a.pack)-parseInt(b.pack))
 return {name:names[i],active,options}
})
const headerCart=$('.bar .cart')
const floatingCart=headerCart.cloneNode(true)
floatingCart.hidden=true
dialog.before(floatingCart)
// Keep the same navigation and search field mounted across routes.
const siteHeader = $('header')
const bonusStrip = $('.welcome-bonus')
const searchToggle = $('.search-toggle')
function toggleSearch(open) {
  searchToggle.setAttribute('aria-expanded', String(open))
  if (open) search.querySelector('input').focus({preventScroll:true})
}
searchToggle.onclick = () => toggleSearch(searchToggle.getAttribute('aria-expanded') !== 'true')
siteHeader.addEventListener('keydown', e => {
  if (e.key === 'Escape' && searchToggle.getAttribute('aria-expanded') === 'true') {
    toggleSearch(false)
    searchToggle.focus({preventScroll:true})
  }
})
document.addEventListener('pointerdown', e => {
  if (!search.contains(e.target) && !searchToggle.contains(e.target)) toggleSearch(false)
})
siteHeader.addEventListener('focusout', e => {
  if (e.relatedTarget && !siteHeader.contains(e.relatedTarget)) toggleSearch(false)
})
function syncHeader() {
  const pinned = scrollY > bonusStrip.offsetHeight + 4
  if (siteHeader.classList.contains('pinned') !== pinned) {
    siteHeader.classList.toggle('pinned', pinned)
    toggleSearch(pinned && search.contains(document.activeElement) && mobile.matches)
  }
  floatingCart.hidden = scrollY < 120
}
window.addEventListener('scroll', syncHeader, { passive:true })
window.addEventListener('pageshow', syncHeader)
window.addEventListener('resize', syncHeader)
window.addEventListener('hashchange', () => {
  toggleSearch(false)
  requestAnimationFrame(syncHeader)
})

const bag=new Map()
try {
 for(const [id,n] of JSON.parse(sessionStorage.getItem('velumBag')||'[]')){
  if(Number.isSafeInteger(n)&&n>0&&variants.some(x=>x.id===id&&demoPrices[x.sku]))bag.set(id,n)
 }
}catch{}
function syncBag(){
 try{sessionStorage.setItem('velumBag',JSON.stringify([...bag]))}catch{}
 const count=[...bag.values()].reduce((a,b)=>a+b,0)||''
 headerCart.dataset.count=floatingCart.dataset.count=count
 for(const node of document.querySelectorAll('.buy[data-id]'))orderControls(node,variants.find(x=>x.id===node.dataset.id))
 window.dispatchEvent(new Event('bagchange'))
}
syncBag()
const fmt=n=>n.toLocaleString('ru-RU').replace(/ (?!.* )/,' ')
function el(parent,tag,cls,label,run){
 const n=document.createElement(tag);n.className=cls;n.textContent=label||'';if(run)n.onclick=run;parent.append(n);return n
}
function action(parent,cls,label,run){return el(parent,'button',cls,label,run)}
function orderControls(parent,x){
 const count=bag.get(x.id)||0
 parent.replaceChildren()
 function update(n){
 if(n)bag.set(x.id,n);else bag.delete(x.id)
 syncBag()
 if(dialog.open&&title.textContent==='Корзина')openScreen('cart')
 }
 parent.dataset.id=x.id
 if(!count){
 if(demoPrices[x.sku]) action(parent,'pill','В корзину',()=>update(1))
 else action(parent,'pill','Уточнить цену',()=>{location.hash='/contact?sku='+encodeURIComponent(x.name+' · '+x.sku)})
 }else{
 const box=el(parent,'div','counter')
 action(box,'','−',()=>update(count-1)).ariaLabel='Уменьшить количество'
 action(box,'',count+' шт.',()=>openScreen('cart'))
 action(box,'','+',()=>update(count+1)).ariaLabel='Увеличить количество'
 }
}
function drawCard(card,p){
 const x=p.active,price=demoPrices[x.sku],view=()=>openScreen(x.id)
 card.replaceChildren()
 const preview=action(card,'preview','',view)
 preview.ariaLabel='Открыть '+p.name+' · '+x.pack
 const photo=el(preview,'img','')
 photo.alt=p.name+' · '+x.pack
 photo.src='vials/'+x.sku+'.webp'
 const content=el(card,'div','details')
 action(content,'name',p.name,view)
 function choose(v){p.active=v;drawCard(card,p)}
 function options(){
 title.textContent=p.name;panel.replaceChildren();el(panel,'p','','Выберите фасовку')
 for(const v of p.options){
 const btn=action(panel,'row',v.pack+(demoPrices[v.sku]?' · '+fmt(demoPrices[v.sku])+' ₽':''),()=>{choose(v);dialog.close()})
 btn.setAttribute('aria-pressed',String(v===x))
 }
 dialog.classList.add('packs');dialog.addEventListener('close',()=>dialog.classList.remove('packs'),{once:true});dialog.showModal()
 }
 const tags=el(card,'div','vial-tags')
 el(tags,'span','','Флакон')
 if(p.options.length>1){
  const picker=action(tags,'dose',x.pack,options)
  picker.ariaLabel=p.name+' · '+x.pack+' · Выбрать фасовку'
  picker.setAttribute('aria-haspopup','dialog')
 }else el(tags,'span','dose',x.pack)
 const cost=el(content,'div','cost')
 if(price)el(cost,'span','',fmt(price)+' ₽')
 if(price){let points=el(cost,'span','points','+'+fmt(Math.round(price*.3))+' баллов');el(points,'small','','за первый заказ')}
 const actions=el(content,'div','tile-actions')
 orderControls(el(actions,'div','buy'),x)
 action(actions,'pill soft','Подробнее',view)
}
const tabs=[...document.querySelectorAll('.tabs>button')]
function collection(index){
 tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
 rail.replaceChildren()
 if(index){el(rail,'p','empty','Сейчас нет товаров со скидкой.');action(rail,'all','Весь каталог',()=>openScreen('catalog'))}
 else picks.forEach(p=>drawCard(el(rail,'article','tile'),p))
 rail.scrollLeft=0;mark();$('.controls').hidden=$('.pager').hidden=!!index
}
tabs.forEach((b,i)=>b.onclick=()=>collection(i))
collection(0)
function step(){return rail.children[1]?.offsetLeft-rail.children[0]?.offsetLeft}
function jump(i){rail.scrollTo({left:step()*i,behavior:'smooth'})}
function move(d){
 const max=rail.scrollWidth-rail.clientWidth
 rail.scrollTo({left:d>0&&rail.scrollLeft>=max-2?0:d<0&&rail.scrollLeft<2?max:rail.scrollLeft+step()*d,behavior:'smooth'})
}
for(let i=0;i<picks.length;i++)action($('#dots'),'','',()=>jump(i)).ariaLabel='Страница '+(i+1)
function mark(){
 if(rail.children.length<3)return
 const max=rail.scrollWidth-rail.clientWidth
 const stride=step()
 const last=Math.ceil(max/stride)
 const current=rail.scrollLeft>=max-2?last:Math.round(rail.scrollLeft/stride)
 Array.from($('#dots').children).forEach((b,i)=>{
  b.hidden=i>last
  b.setAttribute('aria-pressed',String(i===current))
 })
}
new ResizeObserver(mark).observe(rail)
rail.onscroll=mark;mark()
$('.swipe').onclick=()=>move(1)
Array.from($('.controls').children).forEach((b,i)=>b.onclick=()=>move(i?1:-1))
topics.forEach(([name,description,tint],i)=>{
 const btn=action($('.topic-grid'),'topic','',()=>openScreen('catalog','',name))
 // Sample only the unlettered part of each portrait in the original 2880 × 1204 sheet.
 const [x,y,w,h]=[
  [166,261,806,336],[1030,261,806,336],
  [2352,265,320,320],[455,742,234,234],[1081,742,234,234],
  [1750,742,234,234],[2370,742,234,234]
 ][i]
 btn.style.setProperty('--tint',tint)
 const portrait=el(btn,'span','topic-photo')
 portrait.style.cssText='aspect-ratio:'+w+'/'+h+';background-size:'+2880/w*100+'% '+1204/h*100+'%;background-position:'+x/(2880-w)*100+'% '+y/(1204-h)*100+'%'
 el(btn,'span','topic-name',name)
 if(i<2){
  el(btn,'span','desc',description)
  el(btn,'span','see','Смотреть подборку')
 }else{
  btn.title=description
  el(btn,'span','topic-arrow').ariaHidden='true'
 }
})
