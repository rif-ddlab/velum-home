const $=s=>document.querySelector(s)
const rail=$('#rail'), mobile=matchMedia('(max-width:739px)')
const names=['Semaglutide','GHK-Cu','MOTS-c','BPC-157','Adamax','DSIP','5-Amino-1MQ','AICAR']
const picks=['SM10','CU50','MS10','BC10','ADA5','DS2','5AM','AR50'].map((sku,i)=>{
 const active=variants.find(x=>x.sku===sku)
 const options=variants.filter(x=>x.name===active.name&&x.form===active.form).sort((a,b)=>parseInt(a.pack)-parseInt(b.pack))
 return {name:names[i],active,options}
})
const bag=new Map()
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
 for(const node of document.querySelectorAll('.buy[data-id="'+x.id+'"]'))orderControls(node,x)
 if(dialog.open&&title.textContent==='Корзина')openScreen('cart')
 $('.cart').dataset.count=[...bag.values()].reduce((a,b)=>a+b,0)||''
 }
 parent.dataset.id=x.id
 if(!count){
 const buy=action(parent,'pill','В корзину',()=>update(1));buy.disabled=!demoPrices[x.sku]
 }else{
 const box=el(parent,'div','counter')
 action(box,'','−',()=>update(count-1)).ariaLabel='Уменьшить количество'
 action(box,'',count+' шт.',()=>openScreen('cart'))
 action(box,'','+',()=>update(count+1)).ariaLabel='Увеличить количество'
 }
}
function renderBag(parent){
 if(!bag.size)return el(parent,'p','','В корзине пока нет товаров.')
 let sum=0
 for(const [id,n] of bag){
 const x=variants.find(v=>v.id===id),price=demoPrices[x.sku]*n;sum+=price
 const row=el(parent,'div','bagrow')
 el(row,'strong','',x.name+' · '+x.pack+' · '+fmt(price)+' ₽')
 orderControls(el(row,'div','buy'),x)
 action(row,'remove','Удалить',()=>{bag.delete(id);document.querySelectorAll('.buy[data-id="'+id+'"]').forEach(node=>orderControls(node,x));$('.cart').dataset.count=[...bag.values()].reduce((a,b)=>a+b,0)||'';openScreen('cart')})
 }
 el(parent,'p','', 'Итого '+fmt(sum)+' ₽')
}
function renderOffer(parent,x){
 el(parent,'p','',fmt(demoPrices[x.sku])+' ₽')
 orderControls(el(parent,'div','buy'),x)
 el(parent,'p','','Паспорт партии пока недоступен.')
}
function firstQuestion(parent){
 el(parent,'p','quiz-question','Вопрос 1 из 4 · Выберите один вариант')
 ;['Стать стройнее','Сохранить упругость и свежесть кожи','Чувствовать больше энергии','Лучше высыпаться','Стать сильнее и быстрее восстанавливаться','Улучшить память и концентрацию','Усилить сексуальное желание'].forEach(label=>{
 const choice=action(parent,'row quiz-choice',label,()=>{parent.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===choice)))})
 })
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
 const btn=action(panel,'row',v.pack+' · '+(demoPrices[v.sku]?fmt(demoPrices[v.sku])+' ₽':'Цена уточняется'),()=>{choose(v);dialog.close()})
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
 el(cost,'span',price?'':'pending',price?fmt(price)+' ₽':'Цена уточняется')
 if(price){let points=el(cost,'span','points','+'+fmt(Math.round(price*.3))+' баллов');el(points,'small','','за первый заказ')}
 const actions=el(content,'div','tile-actions')
 orderControls(el(actions,'div','buy'),x)
 action(actions,'pill','Подробнее',view)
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
