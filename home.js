const dialog=document.querySelector('dialog'), title=document.querySelector('#heading'), panel=document.querySelector('#body'),search=document.querySelector('#search')
const screens={
 menu:['Меню','', ['catalog','quiz','calc','docs','contact','cart']],
 contact:['Связаться','Контакты специалиста уточняются. Для персональной консультации можно начать подбор.',['quiz']],
 quality:['Проверка каждой партии','В разделе документов найдите нужный товар по названию или артикулу и проверьте, доступен ли паспорт выбранного варианта.',['docs']],
 catalog:['Каталог',''],docs:['Документы','Найдите товар по названию или артикулу, чтобы проверить доступность паспорта партии.'],
 cart:['Корзина','В корзине пока нет товаров.',['catalog']],
 quiz:['Получите персональную подборку и скидку до 30%','Ответьте на 4 вопроса и оставьте номер телефона. Специалист VELUM проверит наличие и пришлёт подборку с ценами и промокодом в Telegram или MAX. Если вам удобнее, обсудим всё по телефону.',['directions']],
 directions:['Чего вам хочется больше всего?','Снижение веса · Упругость и свежесть кожи · Энергия и долголетие · Качество сна · Сила и восстановление · Память и концентрация · Сексуальная энергия'],
 calc:['Калькулятор','Расчёт пока недоступен. Параметры уточняются.',['catalog']],
 bonus:['Кешбэк до 30%','Условия начисления баллов за первый заказ уточняются.'],
 delivery:['Бесплатная доставка','По России в ПВЗ СДЭК от 5 000 ₽. Сроки и условия доставки уточняются.']
}
function openScreen(key,q='',topic=''){
 const item=variants.find(x=>x.id===key)
 const [heading,text,links=[]]=item?[item.name,item.form+' · '+item.pack+' · '+item.sku+' · '+item.id,['catalog']]:screens[key]
 title.textContent=heading;panel.replaceChildren()
 function add(tag,label,parent=panel){let el=document.createElement(tag);el.textContent=label;parent.append(el);return el}
 if(key==='cart')renderBag(panel)
 else if(key==='directions')firstQuestion(panel)
 else if(text)add('p',text)
 if(topic){let clear=add('button',topic+' ×');clear.className='filter';clear.style.background=topics.find(t=>t[0]===topic)[2];clear.onclick=()=>openScreen('catalog')}
 if(item && demoPrices[item.sku])renderOffer(panel,item)
 else 
 if(item){add('p','Цена и наличие уточняются. Паспорт партии пока недоступен.');add('p','Только для лабораторных исследований. Не для применения у человека.')}
 for(const id of links){let b=add('button',({quiz:'Подбор',directions:'Начать подбор',catalog:key==='menu'?'Каталог':'Открыть каталог'})[id]||screens[id][0]);b.dataset.go=id;b.className=key==='menu'?'row':'pill'}
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
 if(key==='catalog'||key==='docs'||key==='kits'){
 const input=add('input','');input.type='search';input.placeholder='Поиск по каталогу';input.setAttribute('aria-label',input.placeholder);input.value=q
 const list=add('div','')
 function render(){
 list.replaceChildren();let v=input.value.trim().toLowerCase()
 const pool=key==='kits'?variants.filter(x=>/картридж|ручка/i.test(x.form)):topic?variants.filter(x=>linesById[x.id]?.includes(topic)):variants;let rows=pool.filter(x=>[x.name,x.sku,x.id].some(t=>t.toLowerCase()===v))
 if(!rows.length)rows=pool.filter(x=>[x.name,x.sku,x.id].some(t=>t.toLowerCase().includes(v)))
 if(!rows.length)add('p','Ничего не найдено. Проверьте название или артикул.',list)
 for(const x of rows){let b=add('button',x.name,list);b.className='row';b.dataset.go=x.id;add('small',x.form+' · '+x.pack+' · '+x.sku+' · '+x.id,b)}
 }
 input.oninput=render;render();input.focus()
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)openScreen(b.dataset.go);if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()})
document.querySelector('.close').onclick=()=>dialog.close()
search.onsubmit=e=>{e.preventDefault();openScreen('catalog',search.querySelector('input').value)}
const heroSearch=search.querySelector('input')
heroSearch.oninput=()=>{if(heroSearch.value)openScreen('catalog',heroSearch.value)}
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
