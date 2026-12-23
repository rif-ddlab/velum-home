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
 el(parent,'p','','Вопрос 1 из 4 · Выберите один вариант')
 ;['Стать стройнее','Сохранить упругость и свежесть кожи','Чувствовать больше энергии','Лучше высыпаться','Стать сильнее и быстрее восстанавливаться','Улучшить память и концентрацию','Усилить сексуальное желание'].forEach(label=>{
 const choice=action(parent,'row',label,()=>{parent.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===choice)))})
 })
}
function drawCard(card,p){
 const x=p.active,price=demoPrices[x.sku],view=()=>openScreen(x.id)
 card.replaceChildren()
 const preview=action(card,'preview','',view)
 preview.ariaLabel='Открыть '+p.name+' · '+x.pack
 if(x.sku==='BC2'){
  preview.textContent='BPC-157 · 2 мг — фото пока нет'
 }else{
  const photo=el(preview,'img','')
  photo.alt=p.name+' · '+x.pack
  photo.src='photos/'+x.sku+'.webp'
 }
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
 const sizes=el(content,'div','sizes')
 const visible=p.options.slice(0,3);if(!visible.includes(x))visible[2]=x
 for(const v of visible)action(sizes,'size',v.pack,()=>choose(v)).setAttribute('aria-pressed',String(v===x))
 if(p.options.length>3)action(sizes,'more','+'+(p.options.length-3),options)
 action(content,'picker',x.pack,options)
 const cost=el(content,'div','cost')
 el(cost,'span',price?'':'pending',price?fmt(price)+' ₽':'Цена уточняется')
 if(price){let points=el(cost,'span','points','+'+fmt(Math.round(price*.3))+' баллов');el(points,'small','','за первый заказ')}
 orderControls(el(content,'div','buy'),x)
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
function step(){return rail.children[2]?.offsetLeft-rail.children[0]?.offsetLeft}
function jump(i){rail.scrollTo({left:step()*i,behavior:'smooth'})}
function move(d){
 const max=rail.scrollWidth-rail.clientWidth
 rail.scrollTo({left:d>0&&rail.scrollLeft>=max-2?0:d<0&&rail.scrollLeft<2?max:rail.scrollLeft+step()*d,behavior:'smooth'})
}
for(let i=0;i<4;i++)action($('#dots'),'','',()=>jump(i)).ariaLabel='Страница '+(i+1)
function mark(){if(rail.children.length<3)return;Array.from($('#dots').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Math.round(rail.scrollLeft/step()))))}
rail.onscroll=mark;mark()
$('.swipe').onclick=()=>move(1)
Array.from($('.controls').children).forEach((b,i)=>b.onclick=()=>move(i?1:-1))
topics.forEach(([name,description,tint],i)=>{
 const btn=action($('.topic-grid'),'topic','',()=>openScreen('catalog','',name))
 const w=i<3?832:616,h=i<3?444:336,x=i<3?160+864*i:160+648*(i-3),y=i<3?256:732
 btn.style.cssText='--tint:'+tint+';--sx:'+2880/w*100+'%;--sy:'+1204/h*100+'%;--x:'+x/(2880-w)*100+'%;--y:'+y/(1204-h)*100+'%;--my:'+(144+i*240)/1616*100+'%'
 el(btn,'span','lower-photo');const label=el(btn,'span','topic-name',name)
 label.innerHTML=name.replace(' и ',' <br>и ')
 el(btn,'span','desc',description)
 el(btn,'span','see','Смотреть подборку')
})
