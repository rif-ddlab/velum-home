Object.assign(screens,{
 kits:['Ручка и картриджи','Ручка пока недоступна отдельно. Совместимость не подтверждена, поэтому собрать комплект пока нельзя. Ниже показаны все картриджи.'],
 returns:['Условия возврата','Сохраните упаковку и номер заказа. Условия возврата уточняются.',['contact']],
 orders:['Мои заказы','История заказов пока недоступна. Для уточнения статуса понадобится номер заказа.',['contact']],
 blog:['Блог','Пока нет опубликованных материалов.',['quality']],
 business:['Оптовым покупателям','Для уточнения условий подготовьте список позиций и количество.',['contact']],
 lot:['Паспорт партии','База паспортов пока не подключена. Запросите документ у специалиста, указав номер с упаковки.',['contact','docs']],
 bonus:['Кешбэк и баллы','За первый заказ — 30% баллами, за следующие — 10, 20 или 30% в зависимости от статуса. Один балл равен одному рублю. Условия списания уточняются.'],
 quality:['Как мы проверяем качество','Результаты лабораторной проверки относятся к конкретной партии. В паспорте сверьте название, номер с упаковки и результаты анализа. Документы для отдельных партий пока не загружены.',['docs']]
})
for(const [i,key] of ['delivery','bonus','contact'].entries()){
 const icon=document.querySelector('.perks [data-go="'+key+'"] svg').cloneNode(true)
 document.querySelectorAll('.terms article')[i].prepend(icon)
}
const kit=document.querySelector('.kit')
function markPart(active){
 kit.querySelector(':scope > output')?.remove()
 for(const b of kit.querySelectorAll(':scope > button')) b.setAttribute('aria-expanded',String(b===active))
 if(!active)return
 const tag=document.createElement('output')
 tag.textContent=active.textContent
 kit.append(tag)
 const edge=tag.offsetWidth/2+6
 tag.style.left=Math.max(edge,Math.min(kit.clientWidth-edge,active.offsetLeft))+'px'
 tag.style.top=Math.max(tag.offsetHeight+4,active.offsetTop-active.offsetHeight/2-6)+'px'
}
document.addEventListener('click',event=>{
 const pin=event.target.closest('.kit > button')
 markPart(pin?.getAttribute('aria-expanded')==='false'?pin:null)
})
kit.addEventListener('keydown',e=>{if(e.key==='Escape')markPart(null)})
window.addEventListener('resize',()=>markPart(null))
const compactFooter=matchMedia('(max-width:739px)')
function footerGroups(){
 for(const group of document.querySelectorAll('footer details')){
  group.open=!compactFooter.matches
  group.querySelector('summary').tabIndex=compactFooter.matches?0:-1
 }
}
compactFooter.addEventListener('change',footerGroups)
footerGroups()
document.querySelector('#lot').onsubmit=e=>{
 e.preventDefault()
 openScreen('lot')
 title.textContent='Партия '+e.target.querySelector('input').value.trim()
}
for(const button of document.querySelectorAll('[data-legal]')){
 button.onclick=()=>{
  screens.legal=[button.textContent,'Документ пока не опубликован.']
  openScreen('legal')
 }
}

const stageTrack = document.querySelector('.process-track')
const production = stageTrack.querySelector('#production')
const stages = [...production.querySelectorAll('.process button')]
let activeStage = 0

function showStage(index) {
 if (index === activeStage) return
 activeStage = index
 stages.forEach((button, i) => {
  button.setAttribute('aria-expanded', String(i === index))
  document.getElementById(button.getAttribute('aria-controls')).hidden = i !== index
 })
}

// The three stages share one native scroll range in both directions.
let pinOffset = 0, stageDistance = 0
function syncStage() {
 if (!stageDistance) return
 const progress = (pinOffset - stageTrack.getBoundingClientRect().top) / stageDistance
 const index = Math.floor(progress * stages.length)
 showStage(Math.max(0, Math.min(stages.length - 1, index)))
}
function sizeStage() {
 stageDistance = stageTrack.offsetHeight - production.offsetHeight
 pinOffset = Math.round((window.innerHeight - production.offsetHeight) / 2)
 production.style.setProperty('--pin', pinOffset + 'px')
 syncStage()
}
stages.forEach((button, index) => {
 button.addEventListener('click', () => {
  if (index === activeStage) return
  if (stageDistance) {
   const start = stageTrack.getBoundingClientRect().top - pinOffset
   const center = stageDistance * (index + .5) / stages.length
   window.scrollBy({top:start + center, behavior:'instant'})
  }
  showStage(index)
 })
})
new ResizeObserver(sizeStage).observe(stageTrack)
window.addEventListener('resize', sizeStage)
window.addEventListener('scroll', syncStage, {passive:true})
window.addEventListener('pageshow', sizeStage)
sizeStage()
