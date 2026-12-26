;(() => {
  // Text inputs can match :focus-visible even when focused by a mouse or touch.
  document.addEventListener('pointerdown', () => document.documentElement.classList.add('pointer-focus'), true)
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') document.documentElement.classList.remove('pointer-focus')
  }, true)

  const root = $('#pages'),
    home = $('#homepage'),
    homeTitle = document.title
  const { questions, info, artwork } = storeData
  const forms = [
    'Флакон',
    'Картридж, 1 камера, раствор',
    'Картридж, 1 камера, лиофилизат',
    'Картридж, 2 камеры',
  ]
  const v = (id) => variants.find((x) => x.id === id),
    priced = (x) => demoPrices[x.sku],
    money = (n) => fmt(n) + ' ₽',
    price = (x) => (priced(x) ? money(priced(x)) : '')
  const esc = (s) =>
    String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  const flat = (s) => s.toLowerCase().replace(/[\s-]/g, '').replace(/mg/g, 'мг')
  const duplicate = (x) => variants.some((y) => y !== x && y.sku === x.sku)
  const code = (x) => esc(x.sku) + (duplicate(x) ? ' · ' + x.id : '')
  const packLabel = (x) =>
    esc(x.pack || x.id) +
    (variants.some((y) => x !== y && x.name === y.name && x.form === y.form && x.pack === y.pack)
      ? ' · ' + x.id
      : '')
  const inquiry = (x) => encodeURIComponent([x.name, x.form, x.pack, x.sku, x.id].join(' · '))
  function matches(q, list = variants) {
    const words = q.trim().toLowerCase().split(/\s+/)
    const exact = list.filter((x) => [x.name, x.id, x.sku].some((s) => flat(s) === flat(q)))
    return exact.length
      ? exact
      : list.filter((x) =>
          words.every((w) => flat([x.name, x.sku, x.id, x.form, x.pack].join(' ')).includes(flat(w))),
        )
  }
  const link = (route, label, cls = 'vp-btn') =>
    '<a class="' + cls + '" href="#/' + route + '">' + label + '</a>'
  const btn = (key, label, cls = 'vp-btn') =>
    '<button type="button" class="' + cls + '" data-go="' + key + '">' + label + '</button>'
  const crumb = (label, parent = '') =>
    '<div class="vp-crumb"><a href="#top">Главная</a> / ' + parent + esc(label) + '</div>'
  const note = '<small>Только для лабораторных исследований. Не для применения у человека.</small>'
  const band = (h, p, act = '', img = 'velum-batch.jpg') =>
    '<section class="vp-band" style="--art:url(' +
    img +
    ')"><h1>' +
    h +
    '</h1><p>' +
    p +
    '</p>' +
    act +
    '</section>'
  // Photo master numbers from the VELUM v37 product sheet.
  const cartridgePhotos = {
    '011': 'solution', '021': 'solution', '028': 'solution',
    '036': 'solution', '081': 'solution', '101': 'solution', '135': 'solution',
    '089': 'powder', '247': 'powder',
    '013': 'dual-mint', '053': 'dual-plum', '091': 'dual-plum', '103': 'dual-plum',
  }
  // The cartridge photos already include the tilt, unlike the vial cutouts.
  const straighten = { solution: 15, powder: -18.5, 'dual-mint': -8, 'dual-plum': 8 }
  function picture(x, catalog = false) {
    const master = artwork[x.id]
    const vial = x.form === 'Флакон'
    const color = info[x.name]?.color || '#e3e9db'
    const alt = master ? [x.name, x.form, x.pack].filter(Boolean).join(' · ') : x.form
    const sample = x.form === forms[3] ? 'dual-mint' : x.form === forms[2] ? 'powder' : 'solution'
    const asset = vial ? (master || 'vial') : (cartridgePhotos[master] || sample)
    const shot = shots.has(x.sku)
    const src = 'catalogue/' + (shot ? 'ref-'+x.sku.split('(')[0] : asset) + '.webp'
    const img = `<img loading="lazy" decoding="async" alt="${esc(alt)}" src="${src}">`
    const content = catalog && (!vial || shot)
      ? `<div class="vp-tilt" style="--turn:${shots.get(x.sku) ?? straighten[asset]}deg;--shot:url('${src}')">${img}</div>`
      : img
    return `<div class="vp-photo${shot ? ' vp-shot' : vial ? '' : ' vp-cartridge'}" style="--tint:${color}">${content}</div>`
  }
  let params, route, id
  function goto(path) {
    if (location.hash === '#/' + path) render()
    else location.hash = '/' + path
  }
  // Hash navigation keeps direct links usable on a static host.
  const pages = {
    catalog,
    product,
    docs,
    quiz,
    calc,
    contact: contactPage,
    business: contactPage,
    about: article,
    quality: article,
    bonus: article,
    returns: article,
    delivery: article,
    blog: article,
    checkout,
    success: order,
    orders: account,
    order,
    login: account,
    register: account,
  }
  window.routeStore = (key, q = '', topic = '') => {
    let path = v(key)
      ? 'product/' + key
      : key === 'directions'
        ? 'quiz/1'
        : key === 'kits'
          ? 'catalog?kits=1'
          : key
    if (!Object.hasOwn(pages, path.split(/[/?]/)[0])) return false
    if (dialog.open) dialog.close()
    if (topic || q) path += '?' + new URLSearchParams(topic ? { topic } : { q })
    search.reset()
    goto(path)
    return true
  }
  let payObserver
  function render() {
    payObserver?.disconnect()
    root.classList.remove("pay-in-view")
    if (dialog.open) dialog.close()
    const [path, query] = location.hash.slice(2).split('?')
    ;[route, id] = path.split('/')
    params = new URLSearchParams(query)
    const inside = location.hash.startsWith('#/')
    document.body.dataset.view = inside ? route : ''
    const current = route === 'product' ? 'catalog' : route
    siteHeader.querySelectorAll('nav button').forEach(button => {
      if (inside && button.dataset.go === current) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    })
    home.hidden = inside
    root.hidden = !inside
    if (!inside) {
      root.replaceChildren()
      document.title = homeTitle
      const anchor = document.getElementById(location.hash.slice(1))
      if (anchor) anchor.scrollIntoView({ behavior: 'instant' })
      else scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    root.replaceChildren()
    if (Object.hasOwn(pages, route)) pages[route]()
    else missing()
    document.title = (root.querySelector('h1')?.textContent || 'Каталог') + ' — VELUM'
    root.focus({ preventScroll: true })
    scrollTo({ top: history.state?.offset || 0, behavior: 'instant' })
  }
  function missing() {
    root.innerHTML = band(
      'Страница не найдена',
      'Проверьте ссылку или вернитесь к каталогу.',
      btn('catalog', 'Открыть каталог'),
    )
  }
  function remember() {
    history.replaceState({ ...history.state, offset: scrollY }, '')
  }
  root.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('a, [data-go]')) remember()
    },
    true,
  )
  window.addEventListener('hashchange', (event) => {
    if (new URL(event.oldURL).hash.startsWith('#/catalog') && location.hash.startsWith('#/product/'))
      history.replaceState({ ...history.state, catalog: true }, '')
    render()
  })
  window.addEventListener('bagchange', () => {
    if (route === 'checkout') {
      const f = root.querySelector('form')
      const values = f ? [...f.elements].map((el) => el.value) : []
      checkout()
      const updated = root.querySelector('form')
      if (updated)
        values.forEach((value, i) => {
          if (updated.elements[i].type !== 'checkbox') updated.elements[i].value = value
        })
    }
  })
  // v11 photography is specific to the pictured SKU and pack.
  const shots = new Map(Object.entries({
    '5AM':15, CU50:-7, BC10:5, ADA5:-13, DS2:22, AR50:-20, GND2:-3,
    BB10:-15, 'C1P-ET10':-18.5, 'C1-10AM':15, 'KLOW80(BBKG80)':9,
    AE1:-20, 'C2-BC10':8, 'C2-10AM':-8
  }))
  const featuredCodes = [...shots.keys()]
  const directions = [0,1,2,4,5,3,6]
  const shortNames = ['Снижение веса','Кожа','Энергия','Сон','Сила','Память','Влечение']
  const colors = ['#5b978c','#cc8890','#c9924a','#9082bb','#784f69','#557da6','#ae4b68']
  const labIcon = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 2h8M10 2v7L3 20q-1 2 2 2h14q3 0 2-2L14 9V2M7 14h10"/></svg>'
  const selected = new Map()
  const groupKey = x => x.name + '|' + x.form
  const rank = x => {
    const index = featuredCodes.indexOf(x.sku)
    return index < 0 ? (priced(x) ? 20 : 30) : index
  }
  const defaultOption = row => row.find(x => x.id === selected.get(groupKey(x)))
    || row.find(x=>shots.has(x.sku)) || row.find(priced) || row[0]
  const bonus = x => priced(x)
    ? '<span class="shop-bonus" title="За первый заказ">+' + fmt(Math.round(priced(x)*.3)) + ' баллов</span>' : ''
  const shortForm = x => x.form === forms[0] ? 'Флакон' : 'Картридж'
  const unit = x => x.form === forms[0] ? 'флакон' : 'картридж'
  const pack = x => x.pack ? packLabel(x) : code(x)
  function purchase(container,x) {
    if (priced(x)) orderControls(el(container,'div','buy'),x)
    else container.insertAdjacentHTML('beforeend',link('contact?sku='+inquiry(x),'Уточнить цену','shop-inquiry'))
  }
  function positionCount(n){
    const end = n%100>=11 && n%100<=14 ? 'ий' : n%10===1 ? 'ия' : [2,3,4].includes(n%10) ? 'ии' : 'ий'
    return n + ' позиц' + end
  }
  function catalog() {
    const prices = variants.map(priced).filter(Boolean)
    const low = Math.min(...prices), high = Math.max(...prices)
    const types = params.has('kits') ? '123' : params.get('forms') || ''
    const help = `<aside class="shop-help"><strong>Помочь с выбором?</strong>
      <p>Ответьте на 4 вопроса, чтобы получить консультацию</p>${link('quiz','Пройти подбор')}</aside>`
    root.innerHTML = crumb('Каталог продукции') + `
      <div class="shop-heading"><h1>Каталог продукции</h1><span id="shop-total"></span>
        <div class="shop-note">${labIcon}<span>Только для научных исследований.<br>Не для применения у человека.</span></div></div>
      <section class="shop-layout">
        <div class="shop-directions">${[-1,...directions].map(i=>`
          <button data-dir="${i}" style="--dot:${colors[i]||'transparent'}">
            <span>${shortNames[i]||'Все направления'}</span><b>${i===0?'Вес':shortNames[i]||'Все'}</b><em></em>
          </button>`).join('')}</div>
        <label class="shop-search"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="8"/><path d="m16 16 6 6"/></svg>
          <input id="vp-query" type="search" aria-label="Поиск товаров" placeholder="Название, артикул или фасовка" value="${esc(params.get('q'))}"></label>
        <button id="vp-filter" aria-controls="vp-filter-panel" aria-expanded="false">Фильтры</button>
        <select id="vp-sort" aria-label="Сортировка"><option value="">По популярности</option><option value="az">По названию</option><option value="up">Сначала дешевле</option><option value="down">Сначала дороже</option></select>
        <aside class="shop-side" id="vp-filter-panel">
          <div class="shop-filters"><strong>Фильтры</strong>
            <details open><summary>Форма выпуска</summary>
            ${['Флакон','Картридж'].map((name,i)=>`<label><input type="checkbox" value="${i?'123':'0'}" ${(i?/[123]/:/0/).test(types)?'checked':''}>${name}<span></span></label>`).join('')}
            </details>
            <details open><summary>Цена, ₽</summary>
            <div class="shop-range">${['min','max'].map((k,i)=>`<label>${i?'До':'От'}<input type="number" min="0" name="${k}" aria-label="Цена ${i?'до':'от'}" value="${esc(params.get(k))}" placeholder="${i?high:low}"></label>`).join('')}</div>
            <div class="shop-slider">${['min','max'].map((k,i)=>`<input type="range" min="${low}" max="${high}" aria-label="${i?'Верхняя':'Нижняя'} граница цены">`).join('')}</div>
            </details>
            <div class="shop-reset"><span></span><button>Сбросить</button></div>
          </div>${help}
        </aside>
        <div id="vp-results"></div>
      </section>`
    const query=$('#vp-query'), sort=$('#vp-sort'), toggle=$('#vp-filter')
    const checks=[...root.querySelectorAll('.shop-filters input[type=checkbox]')]
    const boxes=[...root.querySelectorAll('.shop-range input')]
    const sliders=[...root.querySelectorAll('.shop-slider input')]
    const dirs=[...root.querySelectorAll('[data-dir]')]
    sort.value=params.get('sort')||''
    function update(k,val){
      if(val!=='') params.set(k,val)
      else params.delete(k)
      if(k!=='page') params.delete('page')
      history.replaceState({},'','#/catalog'+(params.size?'?'+params:''))
      list()
    }
    query.oninput=()=>update('q',query.value)
    sort.onchange=()=>update('sort',sort.value)
    toggle.onclick=()=>toggle.setAttribute('aria-expanded',toggle.getAttribute('aria-expanded')!=='true')
    $('.shop-reset button').onclick=()=>goto('catalog')
    checks.forEach(c=>c.onchange=()=>{
      params.delete('kits')
      update('forms',checks.filter(b=>b.checked).map(b=>b.value).join(''))
    })
    dirs.forEach(b=>b.onclick=()=>update('topic',topics[b.dataset.dir]?.[0]||''))
    boxes.forEach((box,i)=>{
      box.oninput=()=>update(box.name,box.value)
      sliders[i].oninput=()=>{
        box.value=i ? Math.max(+sliders[i].value,+sliders[0].value) : Math.min(+sliders[i].value,+sliders[1].value)
        box.oninput()
      }
    })
    function list(){
      const topic=params.get('topic'), min=boxes[0].value, max=boxes[1].value
      const filter=params.has('kits')?'123':params.get('forms')
      sliders.forEach((s,i)=>s.value=boxes[i].value || (i?high:low))
      const [a,b]=sliders.map(s=>100*(s.value-low)/(high-low))
      $('.shop-slider').style.background=`linear-gradient(to right,#ddd ${a}%,#333 ${a}% ${b}%,#ddd ${b}%)`
      const groups=new Map()
      for(const x of matches(query.value)){
        if((min && !(priced(x)>=+min)) || (max && !(priced(x)<=+max))) continue
        const key=groupKey(x)
        if(!groups.has(key)) groups.set(key,[])
        groups.get(key).push(x)
      }
      const all=[...groups.values()]
      const hasTopic=(row,t)=>!t||row.some(x=>linesById[x.id]?.includes(t))
      const visible=all.filter(row=>!filter||filter.includes(forms.indexOf(row[0].form)))
      dirs.forEach(d=>{
        const t=topics[d.dataset.dir]?.[0]
        d.setAttribute('aria-pressed',String((topic||'')===(t||'')))
        d.querySelector('em').textContent=visible.filter(row=>hasTopic(row,t)).length
      })
      checks.forEach(c=>c.nextElementSibling.textContent=all.filter(row=>hasTopic(row,topic)&&c.value.includes(forms.indexOf(row[0].form))).length)
      const rows=visible.filter(row=>hasTopic(row,topic)).sort((l,r)=>{
        const x=defaultOption(l), y=defaultOption(r)
        if(sort.value==='az')return x.name.localeCompare(y.name)
        if(sort.value)return (!!priced(y)-!!priced(x)) || ((priced(x)||0)-(priced(y)||0))*(sort.value==='up'?1:-1)
        return Math.min(...l.map(rank))-Math.min(...r.map(rank))
      })
      $('#shop-total').textContent=$('.shop-reset span').textContent=positionCount(rows.length)
      toggle.textContent='Фильтры'+(filter||min||max?' •':'')
      const results=$('#vp-results')
      results.replaceChildren()
      if(!rows.length){
        results.innerHTML='<h2>Совпадений нет</h2>'+link('catalog','Сбросить фильтры')
        return
      }
      const grid=el(results,'div','shop-grid')
      const pages=Math.ceil(rows.length/12), page=Math.max(1,Math.min(pages,parseInt(params.get('page'),10)||1))
      rows.slice((page-1)*12,page*12).forEach(row=>catalogCard(grid,row,topic))
      if(pages>1){
        const nav=el(results,'div','shop-pages')
        for(let i=1;i<=pages;i++){
          const button=action(nav,'',String(i),()=>{update('page',i);$('#vp-results').scrollIntoView()})
          if(i===page)button.setAttribute('aria-current','page')
        }
      }
    }
    list()
  }
  function catalogCard(grid,row,topic){
    const card=el(grid,'article','shop-card')
    function draw(x){
      const label=topic||linesById[x.id]?.[0]
      const i=topics.findIndex(t=>t[0]===label)
      const badge=i<0?'':`<span class="shop-tag" style="--dot:${colors[i]}"><span>${esc(label)}</span><b>${i===0?'Вес':shortNames[i]}</b></span>`
      const separateForm=row.some(y=>pack(y).length>9)
      const mobileLabel=separateForm ? x.form : x.form.slice(10)
      const choices=row.map(y=>`<button aria-pressed="${x===y}">${pack(y)}</button>`).join('')
      card.innerHTML=`
        <a class="vp-open" href="#/product/${x.id}">${picture(x,true)}${badge}<h3>${esc(x.name)}</h3></a>
        <button class="shop-info" aria-label="О веществе ${esc(x.name)}">i</button>
        <div class="shop-options">
          <small>${esc(x.form)}</small>${mobileLabel?`<span class="shop-type">${esc(mobileLabel)}</span>`:""}<div class="shop-choices">${choices}</div>
          <select aria-label="Фасовка ${esc(x.name)}">${row.map(y=>`<option value="${y.id}" ${x===y?'selected':''}>${separateForm?'':shortForm(y)+' · '}${pack(y)}</option>`).join('')}</select>
        </div>
        <div class="shop-price">${priced(x)?'<strong>'+price(x)+'</strong>'+bonus(x):''}</div>`
      purchase(card,x)
      card.querySelector('.shop-info').onclick=()=>{
        title.textContent=x.name
        panel.replaceChildren()
        el(panel,'p','',info[x.name].about)
        action(panel,'pill','Подробнее',()=>openScreen(x.id))
        dialog.showModal()
      }
      function choose(y){
        selected.set(groupKey(x),y.id)
        draw(y)
      }
      card.querySelectorAll('.shop-choices button').forEach((b,j)=>b.onclick=()=>choose(row[j]))
      card.querySelector('select').onchange=e=>choose(v(e.target.value))
    }
    draw(defaultOption(row))
  }

  function materialPanel(details, form, x) {
    const checks = {
      'Флакон': 'температуру хранения закрытого флакона и срок после вскрытия',
      'Картридж, 1 камера, раствор': 'температуру хранения раствора и срок после первого использования картриджа',
      'Картридж, 1 камера, лиофилизат': 'температуру и влажность для лиофилизата, отдельно — срок стабильности раствора',
      'Картридж, 2 камеры': 'температуру хранения до смешивания и срок стабильности после объединения содержимого камер',
    }
    const rows = [['Форма выпуска', form]]
    // Four catalogue records have conflicting quantities. Never derive them from a SKU.
    if (x?.pack) {
      const label = x.pack.endsWith('МЕ') ? 'Активность'
        : x.pack.endsWith('мл') && !x.pack.includes('/') ? 'Объём'
        : details.blend ? 'Масса смеси' : 'Содержание'
      rows.push([label, x.pack])
      if (x.name === 'L-Carnitine') {
        const concentrations = {'600 мг / 10 мл': '60 мг/мл', '1200 мг / 10 мл': '120 мг/мл'}
        if (concentrations[x.pack]) rows.push(['Концентрация', concentrations[x.pack]])
      }
      if (x.name === 'BPC-157 + TB-500') rows.push(['По массе', 'BPC-157 и TB-500 поровну'])
    }
    if (x) rows.push(['Артикул', duplicate(x) ? x.sku + ' · ' + x.id : x.sku])
    const question = x && [
      [x.name, form, x.pack, x.sku, x.id].filter(Boolean).join(' · '),
      'Прошу подтвердить полный состав' + (x.pack ? '' : ' и массу компонентов') +
        ' и указать ' + checks[form] + '.',
    ].join('\n')
    return '<div class="vp-material"><div><h3>Состав</h3><p>' + esc(details.material) +
      '</p><dl>' + rows.map(([term, value]) =>
        '<div><dt>' + term + '</dt><dd>' + esc(value) + '</dd></div>'
      ).join('') + '</dl></div><div><h3>Хранение</h3><p>' +
      esc(details.storageCheck) + '</p><p>На маркировке или в документах серии проверьте ' +
      checks[form] + '.</p>' +
      (x ? link('contact?sku=' + encodeURIComponent(question), 'Уточнить состав и хранение ↗', 'vp-link')
         : '<small>Выберите фасовку для запроса условий хранения.</small>') +
      '</div></div>'
  }

  function reportList(reports) {
    if (!reports.length) return ''
    return `<section class="vr-archive">
      <h2>Лабораторные отчёты</h2>
      <p>Результаты относятся к указанным образцам. Связь с текущими партиями VELUM не&nbsp;подтверждена.</p>
      <div class="vr-grid">${reports.map(r => {
        const url = 'reports/' + encodeURIComponent(r.file)
        const label = esc(r.sample + ' · ' + r.pack)
        return `<article class="vr-card">
          <img loading="lazy" src="${url}" alt="">
          <div>
            <small>${esc(r.lab)} · ${esc(r.date)}</small>
            <h3>${label}</h3>
            <small>Партия ${esc(r.lot)}</small>
            <small>Отчёт № ${esc(r.number)}</small>
          </div>
          <div class="vr-actions">
            <a class="vp-btn" href="${url}" target="_blank" rel="noopener" aria-label="Открыть отчёт ${esc(r.number)}">Открыть ↗</a>
            <a class="vp-btn soft" href="${url}" download aria-label="Скачать отчёт ${esc(r.number)}">Скачать</a>
          </div>
        </article>`
      }).join('')}</div>
    </section>`
  }

  function searchReports(word) {
    if (!word) return storeData.reports
    const key = flat(word)
    const exact = storeData.reports.filter(r => [r.product, r.sample, r.number, r.lot].some(s => flat(s) === key))
    if (exact.length) return exact
    const items = variants.filter(x => [x.sku, x.id].some(s => flat(s) === key))
    if (items.length) return storeData.reports.filter(r =>
      items.some(x => x.name === r.product && x.pack === r.pack))
    return storeData.reports.filter(r => {
      const fields = [r.sample, r.product, r.pack, r.lab, r.number, r.lot, r.date].map(flat)
      return word.split(/\s+/).every(term => fields.some(field => field.includes(flat(term))))
    })
  }

  function product() {
    const first = v(id)
    if (!first) return missing()
    const pool = variants.filter((x) => x.name === first.name)
    const details = info[first.name]
    let activeTab = 0
    function renderInfo(form, x) {
      const selection = [esc(first.name), esc(form), x && packLabel(x)].filter(Boolean).join(' · ')
      const sections = [
        ['Описание', '<h2>О веществе</h2><p>' + esc(details.about) + '</p>' + note],
        ['Состав и хранение', materialPanel(details, form, x)],
        ['Характеристики', `<dl class="detail-attributes"><dt>Наименование</dt><dd>${esc(x.name)}</dd><dt>Форма выпуска</dt><dd>${esc(x.form)}</dd><dt>Фасовка</dt><dd>${pack(x)}</dd><dt>Артикул</dt><dd>${code(x)}</dd></dl>`],
        ['Паспорт серии',
          (x ? '<p>' + selection + ' · Артикул ' + code(x) + '</p>' +
            '<p>Сверьте номер серии на упаковке с номером партии в паспорте.</p>' +
            link('docs?q=' + encodeURIComponent(x.id), 'Найти паспорт ↗', 'vp-link')
            : '<p>Выберите фасовку для поиска паспорта серии.</p>') +
          reportList(storeData.reports.filter(r => r.product === first.name))],
        ['Доставка и оплата',
          '<p>Доставляем по России в пункты выдачи СДЭК. При заказе от 5 000 ₽ доставка бесплатная, для меньших заказов действует тариф СДЭК.</p>' +
          '<p>Способ оплаты уточните до оформления заказа.</p>' +
          link('delivery', 'Условия доставки и оплаты ↗', 'vp-link')],
      ]
      const tabs = sections.map(([title], i) =>
        `<button type="button" ${title==="Паспорт серии"?"data-passport":""} role="tab" id="vp-tab-${i}" aria-controls="vp-panel-${i}" aria-selected="${i === activeTab}" tabindex="${i === activeTab ? 0 : -1}">${title}</button>`
      ).join('')
      const panels = sections.map(([, body], i) =>
        `<div role="tabpanel" id="vp-panel-${i}" aria-labelledby="vp-tab-${i}" tabindex="0" ${i === activeTab ? '' : 'hidden'}>${body}</div>`
      ).join('')
      return `<section class="vp-box vp-about"><div class="vp-tabs" role="tablist" aria-label="Информация о товаре">${tabs}</div>${panels}</section>`
    }
    function bindTabs() {
      const tabs = root.querySelectorAll('.vp-tabs button')
      function activate(index) {
        activeTab = index
        tabs.forEach((tab, i) => {
          tab.tabIndex = i === index ? 0 : -1
          tab.setAttribute('aria-selected', String(i === index))
          $('#vp-panel-' + i).hidden = i !== index
        })
      }
      tabs.forEach((tab, i) => {
        tab.onclick = () => activate(i)
        tab.onkeydown = (event) => {
          const next = {
            ArrowLeft: (i + tabs.length - 1) % tabs.length,
            ArrowRight: (i + 1) % tabs.length,
            Home: 0,
            End: tabs.length - 1,
          }[event.key]
          if (next === undefined) return
          event.preventDefault()
          activate(next)
          tabs[next].focus()
        }
      })
    }
    const groups=forms.map(f=>pool.filter(y=>y.form===f)).filter(row=>row.length)
    const cartridges=groups.filter(items=>items[0].form!==forms[0])
    const formOptions=[groups.find(items=>items[0].form===forms[0]),cartridges.flat()].filter(items=>items?.length)
    const typeLabels=['','1 камера · раствор','1 камера · лиофилизат','2 камеры']
    function show(x) {
      const row=groups.find(items=>items.includes(x))
      const form=x.form
      history.replaceState(history.state,'','#/product/'+x.id)
      selected.set(groupKey(x),x.id)
      const back=label=>history.state?.catalog ? `<button data-back>${label}</button>` : link('catalog',label,'')
      const goBack='<div class="detail-back">'+back('←　Вернуться в каталог')+'</div>'
      const passport=`<button class="detail-pass">${searchReports(x.id).length?'Лабораторные отчёты':'Проверить паспорт партии'} ↗</button>`
      const chosen=esc(form)+' · '+pack(x)
      const amount=priced(x)?'<strong>'+price(x)+'</strong>'+bonus(x):''
      root.innerHTML=crumb(first.name,back('Каталог продукции')+' › ')+`
      <section class="detail-grid">
        <div class="detail-gallery">
          <div class="detail-image">${picture(x)}</div>
          ${groups.length>1?`<div class="detail-thumbs">${groups.map(items=>{
            const y=items.find(a=>a.pack===x.pack)||defaultOption(items)
            return `<button data-pick="${y.id}" aria-pressed="${items===row}" aria-label="${esc(y.form)}">${picture(y)}</button>`
          }).join('')}</div>`:''}
        </div>
        ${goBack}
        <div class="detail-config">
          <h1>${esc(first.name)}</h1>
          <div class="shop-note">${labIcon}Только для научных исследований.</div>
          <h3>Форма выпуска</h3>
          <div class="detail-choice">${formOptions.map(items=>{
            const y=items.includes(x)?x:items.find(a=>a.pack===x.pack && priced(a)) || items.find(a=>a.pack===x.pack) || defaultOption(items)
            return `<button data-form="${shortForm(y)}" data-pick="${y.id}" aria-pressed="${items.includes(x)}">${shortForm(y)}</button>`
          }).join('')}</div>
          ${form!==forms[0] && cartridges.length>1?`<h3>Тип картриджа</h3><div class="detail-choice">${cartridges.map(items=>{
            const y=items.find(a=>a.pack===x.pack)||defaultOption(items)
            return `<button data-type data-pick="${y.id}" aria-pressed="${items===row}">${typeLabels[forms.indexOf(y.form)]}</button>`
          }).join('')}</div>`:''}
          <h3>В одном ${unit(x)}е</h3>
          <div class="detail-choice detail-sizes">${row.map(y=>`
            <button data-pack="${y.id}" data-pick="${y.id}" aria-pressed="${y===x}">${pack(y)}${priced(y)?'<span>'+price(y)+'</span>':''}</button>`).join('')}</div>
          <dl><dt>Артикул</dt><dd>${code(x)}</dd><dt>В упаковке</dt><dd>1 ${unit(x)}${x.pack?' · '+esc(x.pack):''}</dd></dl>
          ${passport}
        </div>
        <aside class="detail-pay">
          ${amount}
          <div class="detail-summary">Ваш выбор<small>${chosen}</small>${passport}</div>
          ${x.name!=='BAC Water' ? '<a class="detail-water" href="#/catalog?q=BAC%20Water">BAC Water <span>Выбрать отдельно ↗</span></a>':''}
          <div class="detail-buy"></div>
          ${priced(x)?'<small>Цена за 1 '+unit(x)+'</small>':''}
        </aside>
      </section>
      ${renderInfo(form,x)}
      <aside class="detail-fixed"><div>${amount}</div><small>${chosen}</small><div class="detail-buy"></div></aside>`
      bindTabs()
      root.querySelectorAll('.detail-buy').forEach(node=>purchase(node,x))
      root.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>history.back())
      root.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
        const attribute=['data-pack','data-form','data-type','data-pick'].find(name=>b.hasAttribute(name))
        show(v(b.dataset.pick))
        root.querySelector('['+attribute+'][aria-pressed=true]')?.focus({preventScroll:true})
      })
      root.querySelectorAll('.detail-pass').forEach(b=>b.onclick=()=>{
        const tab=root.querySelector('[data-passport]')
        tab.click()
        tab.scrollIntoView({block:'center'})
        tab.focus({preventScroll:true})
      })
      payObserver?.disconnect()
      payObserver=new IntersectionObserver(([entry])=>{
        if(entry.target.isConnected) root.classList.toggle('pay-in-view',entry.isIntersecting)
      })
      payObserver.observe(root.querySelector('.detail-pay .detail-buy'))
    }
    show(first)
  }

  function docs() {
    const q = params.get('q') || ''
    root.innerHTML =
      crumb('Документы') +
      `<section class="feature-panel feature-docs">
        <div>
          <h1>Документы<sup>${storeData.reports.length}</sup></h1>
          <p>Найдите лабораторный отчёт по названию образца или номеру партии. Номер указан на упаковке рядом с&nbsp;LOT.</p>
          <form class="vp-find"><input type="search" aria-label="Поиск документов" placeholder="Товар или номер партии" value="${esc(q)}"><button class="feature-action">Найти</button></form>
        </div>
        <div class="report-fan">
          ${storeData.reports.slice(0,3).map(r=>`<a href="reports/${encodeURIComponent(r.file)}" target="_blank" rel="noopener" aria-label="Открыть отчёт ${esc(r.number)} · ${esc(r.sample)}"><img src="reports/${encodeURIComponent(r.file)}" alt=""></a>`).join('')}
        </div>
      </section><section id="vp-found"></section>`
    const f = $('.vp-find'),
      out = $('#vp-found')
    function find() {
      const word = f.firstChild.value.trim(),
        rows = word ? matches(word) : []
      const reports = searchReports(word)
      history.replaceState({}, '', word ? '#/docs?q=' + encodeURIComponent(word) : '#/docs')
      out.innerHTML = reportList(reports) + (word ? link('docs', 'Все документы ↗', 'vp-link') : '')
      if (!word) {
        out.innerHTML += link('quality', 'Как мы проверяем качество ↗', 'vp-link')
        return
      }
      if (reports.length && !rows.length) return
      out.innerHTML += !rows.length
          ? '<h2>Паспорт не найден</h2><p>Проверьте номер «' +
            esc(word) +
            '» или запросите документ у специалиста.</p>' +
            link('contact?sku=' + encodeURIComponent(word), 'Запросить документ')
          : rows
              .map(
                (x) =>
                  '<details ' +
                  (rows.length === 1 ? 'open' : '') +
                  '><summary>' +
                  esc(x.name + ' · ' + x.form + ' · ' + x.pack + ' · ') +
                  code(x) +
                  '</summary><p>Укажите номер с упаковки в запросе.</p><div class="vp-row">' +
                  link('contact?sku=' + inquiry(x), 'Запросить документ') +
                  link('product/' + x.id, 'К товару ↗', 'vp-link') +
                  '</div></details>',
              )
              .join('')
    }
    f.onsubmit = (e) => {
      e.preventDefault()
      find()
    }
    f.firstChild.oninput = () => { if (!f.firstChild.value) find() }
    find()
  }
  function article() {
    const data = {
      about: [
        'О VELUM',
        'Исследовательские пептиды с лабораторной проверкой каждой партии.',
        'velum-batch.jpg',
        [
          ['Каталог', 'Найдите нужную форму выпуска и фасовку.', 'catalog', 'К товарам'],
          [
            'Проверка качества',
            'Сверьте данные упаковки с паспортом партии.',
            'quality',
            'Об этапах проверки',
          ],
          ['Контакты', 'Уточните комплектацию и документы у специалиста.', 'contact', 'Связаться'],
        ],
      ],
      quality: [
        'Как мы проверяем качество',
        'Каждая партия имеет свой номер. По нему можно запросить результаты анализа.',
        'lab.png',
        [
          [
            '01 · Номер партии',
            'Найдите номер на упаковке. Он отличает вашу партию от других партий того же товара.',
          ],
          [
            '02 · Лаборатория',
            'Образцы проходят лабораторный анализ. Метод проверки указан в документах партии.',
          ],
          [
            '03 · Паспорт анализа',
            'Сверьте название, номер партии и результаты анализа.',
            'docs',
            'Найти паспорт',
          ],
        ],
      ],
      delivery: [
        'Доставка и оплата',
        'По России в пункты выдачи СДЭК. При заказе от 5 000 ₽ доставка бесплатная.',
        'support.jpg',
        [
          ['Пункт выдачи', 'Укажите город и адрес удобного ПВЗ при оформлении.'],
          [
            'Стоимость и сроки',
            'До 5 000 ₽ стоимость зависит от тарифа СДЭК. Срок зависит от адреса.',
          ],
          [
            'Оплата',
            'Способ оплаты уточните до оформления.',
            'cart',
            'Вернуться в корзину',
          ],
        ],
      ],
      bonus: [
        'Кешбэк и баллы',
        'За первый заказ вернём 30% стоимости баллами.',
        'velum-batch.jpg',
        [
          ['1 балл = 1 рубль', 'Накопленные баллы можно использовать при следующих покупках.'],
          ['10, 20 или 30%', 'Размер кешбэка за следующие заказы зависит от вашего статуса.'],
          [
            'Скидки и баллы',
            'Правила списания и совмещения со скидками уточните у специалиста.',
            'contact',
            'Задать вопрос',
          ],
        ],
      ],
      returns: [
        'Условия возврата',
        'Если с заказом что-то не так, сохраните упаковку и номер заказа.',
        'support.jpg',
        [
          ['Подготовьте детали', 'Опишите проблему и сфотографируйте видимые повреждения.'],
          [
            'Свяжитесь с нами',
            'Уточните порядок и сроки возврата у специалиста.',
            'contact',
            'Задать вопрос',
          ],
        ],
      ],
      blog: [
        'Блог',
        'Как найти номер партии и\u00a0сверить его с\u00a0паспортом анализа',
        'lab.png',
        [],
      ],
    }
    const [h, p, img, items] = data[route]
    root.innerHTML =
      crumb(h) +
      band(
        h,
        p,
        route === 'blog'
          ? btn('quality', 'О проверке качества')
          : route === 'about'
            ? btn('catalog', 'Открыть каталог')
            : '',
        img,
      ) +
      (route === 'delivery'
        ? '<form class="vp-form vp-find"><input required placeholder="Город доставки" aria-label="Город доставки"><button class="vp-btn">Проверить доставку</button></form><p id="vp-city"></p>'
        : '') +
      '<div class="vp-features">' +
      items
        .map(
          ([t, d, k, l]) =>
            '<article><h3>' +
            t +
            '</h3><p>' +
            d +
            '</p>' +
            (k ? btn(k, l + ' ↗', 'vp-link') : '') +
            '</article>',
        )
        .join('') +
      '</div>'
    if (route === 'delivery')
      $('.vp-find').onsubmit = (e) => {
        e.preventDefault()
        $('#vp-city').textContent =
          e.target.firstChild.value +
          ' · Для подтверждения срока и тарифа нужен адрес ПВЗ.'
      }
  }
  const phone =
    '<label>Телефон<input name="phone" type="tel" autocomplete="tel" required placeholder="+7 999 000 00 00" pattern="(\\+7|8)([ ()\\-]*[0-9]){10}" title="Укажите +7 или 8 и десять цифр"></label>'
  const person =
    '<label>Имя<input name="person" autocomplete="given-name" placeholder="Как к вам обращаться"></label>' +
    phone
  const consent =
    '<label><input required type="checkbox">Согласен на обработку персональных данных</label>'
  function prepare(f) {
    f.onsubmit = (e) => {
      e.preventDefault()
      title.textContent = 'Ваша заявка'
      panel.replaceChildren()
      for (const field of f.elements)
        if (field.value && field.type !== 'checkbox' && !field.disabled) el(panel, 'p', '', field.value)
      if (route === 'quiz')
        el(
          panel,
          'p',
          '',
          root.querySelector('details p').textContent +
            (f.querySelector('input[type=checkbox]').checked ? ' · Интересует консультация' : ''),
        )
      const text = [...panel.children].map(node=>node.textContent).join('\n')
      action(panel, 'pill', 'Скачать заявку', () => {
        const file = document.createElement('a')
        file.href = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
        file.download = 'VELUM.txt'
        file.click()
        setTimeout(()=>URL.revokeObjectURL(file.href),1000)
      })
      action(panel, 'pill', 'Вернуться к форме', () => dialog.close())
      dialog.showModal()
    }
  }
  function contactPage() {
    const wholesale = route === 'business',
      h = wholesale ? 'Оптовым покупателям' : 'Связаться с нами'
    root.innerHTML =
      crumb(h) +
      '<div class="vp-split">' +
      band(
        h,
        wholesale
          ? 'Укажите позиции и\u00a0количество для\u00a0обсуждения условий поставки.'
          : 'Вопросы о документах, комплектации и доставке можно собрать в одной заявке.',
        '',
        wholesale ? 'velum-batch.jpg' : 'support.jpg',
      ) +
      '<form class="vp-form vp-box"><h2>' +
      (wholesale ? 'Запрос на поставку' : 'Ваш вопрос') +
      '</h2>' +
      person +
      (wholesale ? '<label>Организация<input required name="company"></label>' : '') +
      '<label>Сообщение<textarea required rows="4" placeholder="Напишите, что хотите уточнить">' +
      esc(params.get('sku')) +
      '</textarea></label>' +
      consent +
      '<button class="vp-btn">Проверить заявку</button></form></div>'
    prepare($('.vp-form'))
  }
  const calcDrafts = new Map()
  function calc() {
    const mode = ['pen', 'course'].includes(id) ? id : 'vial'
    const pen = mode === 'pen', course = mode === 'course'
    const modes = [['vial', 'Флакон'], ['pen', 'Шприц-ручка'], ['course', 'На курс']]
    const frequencies = ['Каждый день', 'Через день', '2 раза в неделю', 'Раз в неделю']
    const order = pen ? [1, 0, 3] : course ? [1, 3, 0, 2] : [0, 1, 2, 3]
    const help = pen
      ? 'Расчёт для ручки с одинаковыми калиброванными шагами. Укажите число шагов на весь картридж по спецификации модели. Звуковые щелчки могут не соответствовать шагам шкалы.'
      : course
        ? 'Расход рассчитан для одинаковых проб без потерь. При выборе «Через день» первая проба приходится на первый день.'
        : 'Шкала U-100 соответствует 100 единицам на 1 мл. Шаг разметки зависит от шприца. Расчёт не учитывает потери раствора.'
    const fields = [
      pen ? ['Число шагов на весь картридж', 'шагов', []]
        : course ? ['Частота', '', frequencies] : ['Объём шприца U-100', 'мл', ['0,3', '0,5', '1']],
      pen ? ['Масса вещества в картридже', 'мг', ['5', '10', '15', '20', '30', '50']]
        : ['Масса вещества во флаконе', 'мг', ['5', '10', '15', '20', '50']],
      course ? ['Продолжительность', 'нед.', ['2', '4', '8', '12']] : ['Итоговый объём раствора', 'мл', ['1', '2', '3', '5']],
      ['Масса вещества в пробе', 'мг', []],
    ]
    root.innerHTML = crumb('Калькулятор') + `
      <h1>Калькулятор пептидов</h1>
      <nav class="vc-modes" aria-label="Режим расчёта">
        ${modes.map(([key, title]) => `<a href="#/calc${key === 'vial' ? '' : '/' + key}"${key === mode ? ' aria-current="page"' : ''}>${title}</a>`).join('')}
      </nav>
      <form class="vp-form vp-calc vc-${mode}" novalidate>
        <div class="vc-fields">
          ${order.map((i, index) => {
            const [name, unit, presets] = fields[i]
            const frequency = course && i === 0
            return `
            <div class="vc-field">
              <label ${frequency ? '' : `for="vc-${i}"`}><span>0${index + 1}</span>${name}</label>
              <div class="vc-presets" role="group" aria-label="${i === 3 ? 'Единица массы пробы' : unit ? name + ', ' + unit : name}">
                ${(i === 3 ? ['мг', 'мкг'] : presets).map(s =>
                  `<button type="button" data-index="${i}" aria-pressed="false">${s}</button>`).join('')}
              </div>
              <div class="vc-value"><input id="vc-${i}" type="${frequency ? 'hidden' : 'text'}" inputmode="${(pen && i === 0) || (course && i === 2) ? 'numeric' : 'decimal'}" autocomplete="off"
                aria-describedby="unit-${i} err-${i}">
                <span id="unit-${i}">${unit}</span></div>
              <small id="err-${i}" hidden></small>
            </div>`}).join('')}
        </div>
        <section class="vc-result">
          <h2>Результат</h2>
          <div class="vc-scale" ${pen || course ? 'hidden' : ''} aria-hidden="true"><i hidden></i><span>0</span><span></span></div>
          <output aria-live="polite" aria-atomic="true"></output>
          ${course ? '<div class="vc-usage" hidden><i></i></div>' : ''}
          <div class="vc-actions">
          <button type="reset" class="vp-btn">Сбросить</button>
          ${course ? link('catalog', 'В каталог ↗', 'vp-link') : ''}
          </div>
        </section>
      </form>
      <p class="vc-note">${help}</p>
      ${note}`
    const form = root.querySelector('.vp-calc')
    const inputs = fields.map((_, i) => form.querySelector('#vc-' + i))
    const usage = form.querySelector('.vc-usage')
    const output = form.querySelector('output')
    const scale = form.querySelector('.vc-scale')
    const marker = scale.querySelector('i')
    const draft = calcDrafts.get(mode)
    let unit = draft?.unit || 'мг'
    if (draft) order.forEach(i => { inputs[i].value = draft.values[i] })
    // Integer billionths keep comparisons and complete sample counts exact.
    const base = 1000000000n
    function parse(raw) {
      const s = raw.trim().replace(',', '.')
      if (!/^(?:\d{1,9}(?:\.\d{0,9})?|\.\d{1,9})$/.test(s)) return null
      const [whole, fraction = ''] = s.split('.')
      return BigInt(whole + fraction.padEnd(9, '0'))
    }
    function decimal(n) {
      return (n / base).toString() + (n % base ? ',' + (n % base).toString().padStart(9, '0').replace(/0+$/, '') : '')
    }
    function ratio(n, d) {
      if (n % d === 0n) return String(n / d)
      const value = Number(n) / Number(d)
      const text = value.toLocaleString('ru-RU', {maximumSignificantDigits: 9, useGrouping: false})
      return ((parse(text) ?? 0n) * d === n * base ? '' : '≈ ') + text
    }
    function refresh() {
      calcDrafts.set(mode, {unit, values: inputs.map(input => input?.value)})
      const values = inputs.map(input => parse(input?.value || ''))
      const [capacity, mass, volume, sample] = values
      const factor = unit === 'мкг' ? 1000n : 1n
      form.querySelector('#unit-3').textContent = unit
      form.querySelectorAll('[data-index]').forEach(button => {
        const i = Number(button.dataset.index)
        const active = i === 3 ? button.textContent === unit
          : course && i === 0 ? frequencies[Number((values[0] || 0n) / base) - 1] === button.textContent
          : values[i] === parse(button.textContent)
        button.setAttribute('aria-pressed', String(active))
      })
      let error = ''
      order.forEach(i => {
        const field = inputs[i]
        const value = values[i]
        let message = ''
        if (field.value.trim() && !value) message = 'Введите положительное число без единиц измерения.'
        if (((pen && i === 0) || (course && i === 2)) && value && value % base)
          message = 'Укажите целое число.'
        if (!course && i === 3 && mass && sample && sample > mass * factor)
          message = 'Масса пробы превышает массу вещества во флаконе.'
        const hint = form.querySelector('#err-' + i)
        hint.hidden = !message
        hint.textContent = message
        field.setAttribute('aria-invalid', String(!!message))
        if (message && !error) error = message
      })
      marker.hidden = true
      const units = Number((capacity ?? 0n) * 100n) / Number(base)
      const step = units <= 100 ? 1 : 10 ** Math.ceil(Math.log10(units / 100))
      scale.style.setProperty('--minor', units ? (100 * step / units) + '%' : '1%')
      scale.style.setProperty('--major', units ? (1000 * step / units) + '%' : '10%')
      scale.lastElementChild.textContent = capacity ? decimal(capacity * 100n) : 'U-100'
      if (usage) usage.hidden = true
      const missing = order.findIndex(i => !values[i])
      if (error || missing >= 0) {
        output.textContent = error || 'Заполните поле «' + fields[order[missing]][0] + '».'
        return
      }
      const total = mass * factor
      if (pen) {
        const steps = capacity / base
        const part = sample * steps
        const exact = part % total === 0n
        const results = [
          ['Расчётное число шагов', ratio(part, total)],
          ['Масса на шаг', ratio(mass * 1000n, base * steps) + ' мкг'],
        ]
        if (exact) results.push(['Полных проб', String(total / sample)])
        display(results, exact ? '' : 'Заданная масса не соответствует целому числу шагов.')
        return
      }
      if (course) {
        const weeks = volume / base
        const days = weeks * 7n
        const count = [days, (days + 1n) / 2n, weeks * 2n, weeks][Number(capacity / base) - 1]
        const used = sample * count
        const bottles = (used + total - 1n) / total
        const stock = bottles * total
        display([
          ['Флаконов на курс', String(bottles)],
          ['Количество проб', String(count)],
          ['Расход', ratio(used, base * factor) + ' мг'],
          ['Во флаконах', ratio(stock, base * factor) + ' мг'],
          ['Останется', ratio(stock - used, base * factor) + ' мг'],
        ])
        usage.hidden = false
        usage.firstElementChild.style.width = (100 * Number(used) / Number(stock)) + '%'
        return
      }
      const numerator = volume * sample
      const denominator = base * total
      const fits = numerator <= capacity * total
      if (fits) {
        marker.style.left = (100 * Number(numerator) / Number(capacity * total)) + '%'
        marker.hidden = false
      }
      const results = [
        ['Концентрация', ratio(mass, volume) + ' мг/мл'],
        ['Объём пробы', ratio(numerator, denominator) + ' мл'],
        ['Полных проб', String(total / sample)],
      ]
      if (fits) results.unshift(['Отметка U-100', ratio(numerator * 100n, denominator)])
      display(results, fits ? '' : 'Объём пробы превышает вместимость шприца.')
    }
    function display(results, warning = '') {
      output.innerHTML = results.map(([label, value]) =>
        `<span>${label}<strong>${value}</strong></span>`).join('') +
        (warning ? '<b>' + warning + '</b>' : '')
    }
    form.querySelectorAll('[data-index]').forEach(button => {
      button.onclick = () => {
        const i = Number(button.dataset.index)
        const text = button.textContent
        if (i === 3) {
          if (unit === text) return
          const amount = parse(inputs[3].value)
          if (amount) {
            const converted = text === 'мкг' ? amount * 1000n : amount / 1000n
            if ((text === 'мг' && amount % 1000n) || !parse(decimal(converted))) {
              output.textContent = 'Для смены единицы очистите поле массы пробы. Значение выходит за пределы точности.'
              return
            }
            inputs[3].value = decimal(converted)
          }
          unit = text
        } else inputs[i].value = course && i === 0 ? frequencies.indexOf(text) + 1 : text
        refresh()
      }
    })
    form.oninput = refresh
    form.onreset = () => { unit = 'мг'; requestAnimationFrame(refresh) }
    form.onsubmit = e => e.preventDefault()
    refresh()
  }

  let answers = {}
  function quiz() {
    if (!id) {
      root.innerHTML =
        crumb('Подбор') +
        `<section class="feature-panel feature-quiz">
          <div>
            <h1>Персональная <span>подборка<svg aria-hidden="true" viewBox="0 0 310 24"><path d="M3 20Q125 -6 305 10Q230 8 173 18"/></svg></span></h1>
            <p>Ответьте на четыре вопроса, чтобы специалист мог подобрать товары и уточнить цены.</p>
            ${btn('directions', 'Начать подбор', 'feature-action')}
          </div>
          <img src="VELUM-Portrait-B-v02.png" alt="">
        </section>`
      return
    }
    if ((id !== '1' && answers.goal === undefined) || (id === 'finish' && !answers.priority?.length))
      id = '1'
    const qs = (i) => questions[i][1]
    const texts = answers.names || []
    const available = forms.filter(
      (f) => !texts.length || variants.some((x) => x.form === f && texts.includes(x.name)),
    )
    const formLabels = qs(9)
    const stages = {
      1: ['Чего вам хочется больше всего?', qs(0), 'goal', '2'],
      2: [questions[1 + (answers.goal || 0)][0], qs(1 + (answers.goal || 0)), 'detail', '3', '1'],
      3: ['Знакомы ли вы с пептидами?', qs(8), 'level', answers.level === 2 ? 'names' : '4', '2'],
      names: ['Какие пептиды вы ищете?', [], 'names', 'forms', '3'],
      forms: [
        'Какие формы выпуска вы предпочитаете?',
        available.map((f) => formLabels[forms.indexOf(f)]),
        'forms',
        '4',
        'names',
      ],
      4: [
        'Что для вас важно при покупке?',
        qs(10),
        'priority',
        'finish',
        answers.level === 2 ? 'forms' : '3',
      ],
      finish: ['Как с вами связаться?', [], 'finish', '', '4'],
    }
    if (!Object.hasOwn(stages, id)) return missing()
    const [h, opts, key, next, back] = stages[id]
    const n = Number(id) || (id === 'finish' ? 4 : 3)
    root.innerHTML =
      '<section class="vp-quiz"><div class="vp-between"><span>' +
      (id === 'finish' ? 'Последний шаг' : 'Вопрос ' + n + ' из 4') +
      '</span><button id="restart">Начать заново</button></div><progress max="4" value="' +
      n +
      '"></progress><h1>' +
      h +
      '</h1><div id="vp-choice"></div><div class="vp-between">' +
      (back ? link('quiz/' + back, '← Назад', 'vp-link') : '') +
      '<span id="vp-next"></span></div></section>'
    $('#restart').onclick = () => {
      answers = {}
      goto('quiz/1')
    }
    const area = $('#vp-choice')
    if (id === 'finish') {
      const summary = [
        qs(0)[answers.goal],
        ...(answers.detail || []),
        qs(8)[answers.level],
        ...texts,
        ...(answers.forms || []),
        ...(answers.priority || []),
      ]
        .filter(Boolean)
        .join(' · ')
      area.innerHTML =
        '<details><summary>Ваши ответы</summary><p>' +
        esc(summary) +
        '</p>' +
        link('quiz/1', 'Изменить ответы', 'vp-link') +
        '</details><form class="vp-form">' +
        person +
        '<label class="vp-channel">Способ связи<select><option>Telegram</option><option>MAX</option><option>Звонок</option></select></label><label class="vp-call" hidden>Время звонка<input disabled placeholder="Когда удобно позвонить?" required></label><label><input type="checkbox">Интересует консультация в клинике-партнёре</label>' +
        consent +
        '<button class="vp-btn">Отправить заявку</button></form>'
      const f = $('.vp-form'),
        call = f.querySelector('[disabled]')
      f.onchange = () => (call.parentElement.hidden = call.disabled = f.querySelector('select').value !== 'Звонок')
      prepare(f)
      return
    }
    const single = ['1', '3'].includes(id)
    if (!single) answers[key] ??= []
    const forward = action($('#vp-next'), 'vp-btn', 'Продолжить', () => goto('quiz/' + next))
    function validate() {
      forward.disabled = single
        ? answers[key] === undefined
        : ['4', 'names'].includes(id) && !answers[key].length
    }
    validate()
    if (id === 'names') {
      area.innerHTML =
        '<input type="search" placeholder="Название или артикул" aria-label="Поиск пептидов"><div class="vp-row"></div><div class="vp-options"></div>'
      const input = area.firstChild
      function suggestions() {
        const chosen = area.querySelector('.vp-row'),
          list = area.lastChild
        chosen.replaceChildren()
        list.replaceChildren()
        answers.names.forEach((s, i) =>
          action(chosen, 'vp-chip', s + ' ×', () => {
            answers.names.splice(i, 1)
            answers.forms = []
            suggestions()
          }),
        )
        const options = [...new Set(matches(input.value).map((x) => x.name))].filter(
          (s) => !answers.names.includes(s),
        )
        options.slice(0, 7).forEach((s) =>
          action(list, 'vp-option', s, () => {
            answers.names.push(s)
            answers.forms = []
            input.value = ''
            suggestions()
          }),
        )
        if (!options.length) list.textContent = 'Совпадений нет'
        validate()
      }
      input.oninput = suggestions
      suggestions()
      return
    }
    el(
      area,
      'p',
      '',
      single
        ? 'Выберите один вариант'
        : id === '4'
          ? 'Выберите один или несколько вариантов'
          : 'Можно выбрать несколько вариантов или пропустить',
    )
    opts.forEach((s, i) => {
      const b = action(area, 'vp-option', s, () => {
        if (single) {
          if (id === '1' && answers.goal !== i) answers.detail = []
          if (id === '3' && i !== 2) {
            answers.names = []
            answers.forms = []
          }
          answers[key] = i
          goto('quiz/' + (id === '3' && i === 2 ? 'names' : id === '3' ? '4' : next))
        } else {
          answers[key] = answers[key].includes(s)
            ? answers[key].filter((t) => t !== s)
            : [...answers[key], s]
          b.setAttribute('aria-pressed', String(answers[key].includes(s)))
          validate()
        }
      })
      b.setAttribute('aria-pressed', String(single ? answers[key] === i : answers[key].includes(s)))
    })
  }
  // Orders capture the original price. Repeat purchases use the current variant by ID.
  const total = (items) =>
    items.reduce((sum, [k, n, saved]) => sum + (saved?.price ?? priced(v(k))) * n, 0)
  function summary(items) {
    return (
      items
        .map(([k, n, saved]) => {
          const x = saved || v(k)
          return (
            '<div class="vp-item">' +
            picture(x) +
            '<div>' +
            link('product/' + k, esc(x.name), 'vp-link') +
            '<small>' +
            esc(x.form) +
            ' · ' +
            esc(x.pack) +
            '</small>' +
            n +
            ' × ' +
            (saved ? money(saved.price) : price(x)) +
            '</div></div>'
          )
        })
        .join('') +
      '<h3>Товары · ' +
      money(total(items)) +
      '</h3>'
    )
  }
  window.renderBag = (parent) => {
    if (!bag.size) return el(parent, 'p', '', 'Корзина пуста')
    const box = el(parent, 'div', 'vp-bag')
    for (const [k, n] of bag) {
      const x = v(k),
        row = el(box, 'div', 'vp-item')
      row.innerHTML =
        picture(x) +
        '<div>' +
        link('product/' + k, esc(x.name), 'vp-link') +
        '<small>' +
        x.form +
        ' · ' +
        esc(x.pack) +
        ' · ' +
        price(x) +
        '</small><strong>' +
        money(n * priced(x)) +
        '</strong></div>'
      orderControls(el(row.lastChild, 'div', 'buy'), x)
      action(row.lastChild, 'remove', 'Удалить', () => {
        bag.delete(k)
        syncBag()
        openScreen('cart')
      })
    }
    const sum = total([...bag])
    box.insertAdjacentHTML(
      'beforeend',
      '<h3>Товары · ' +
        money(sum) +
        '</h3><p>Доставка · ' +
        (sum >= 5000 ? 'бесплатно в ПВЗ СДЭК' : 'по тарифу СДЭК') +
        '</p><p>До ' +
        fmt(Math.round(0.3 * sum)) +
        ' баллов за заказ</p>' +
        btn('checkout', 'Оформить заказ') +
        btn('catalog', 'Продолжить покупки', 'vp-btn soft'),
    )
  }
  function checkout() {
    if (!bag.size) {
      root.innerHTML = band(
        'Корзина пуста',
        'Добавьте товары для оформления.',
        btn('catalog', 'В каталог'),
      )
      return
    }
    root.innerHTML =
      crumb('Оформление') +
      '<h1>Оформление заказа</h1><div class="vp-split"><form class="vp-form vp-box"><h2>Получатель</h2>' +
      person.replace('name="person"', 'name="person" required') +
      '<h3>Доставка СДЭК</h3><label>Город<input name="city" required></label><label>Желаемый пункт выдачи<input name="point" required placeholder="Адрес ПВЗ"></label>' +
      consent +
      '<div role="alert"></div><button type="submit" class="vp-btn">Оформить заказ</button></form><aside class="vp-box">' +
      summary([...bag]) +
      '<p>Доставка · ' +
      (total([...bag]) >= 5000 ? 'бесплатно' : 'по тарифу СДЭК') +
      '</p>' +
      '<p id="member-info"></p>' + btn('cart', 'Изменить корзину', 'vp-link') +
      '</aside></div>'
    const form = root.querySelector('form')
    const ref = crypto.randomUUID()
    const info = root.querySelector('#member-info')
    let customer
    const submit = form.querySelector('button[type=submit]')
    submit.disabled=true
    api('me').then(({user,rate})=>{
      customer=user?.email || ''
      submit.disabled=false
      if(user){
        if(!form.elements.person.value) form.elements.person.value=user.name
        info.textContent = 'Кешбэк ' + rate + '% · +' + fmt(Math.round(total([...bag])*rate/100)) + ' баллов'
      } else info.innerHTML = link('login?next=checkout','Войти для получения кешбэка','vp-link') + '<small>Без входа заказ доступен в этом браузере 7 дней.</small>'
    }).catch(err=>info.textContent=err.message)
    submitForm(form, async data=>{
      if (!bag.size) return
      const record = await api('orders', {
        ref, customer, items:[...bag].map(([k,n])=>[k,n,priced(v(k))]),
        name:data.person, phone:data.phone, city:data.city, point:data.point, consent:true
      })
      bag.clear()
      syncBag()
      goto('success/' + record.id)
    })
  }
  async function api(endpoint,body) {
    let response,result
    try {
      response=await fetch('/api/'+endpoint,body ? {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
      } : {cache:'no-store'})
      result=await response.json()
    } catch {throw Error('Сервер недоступен. Попробуйте ещё раз.')}
    if(!response.ok) throw Error(result.error || 'Не удалось выполнить запрос.')
    return result
  }
  function submitForm(form,submit) {
    form.onsubmit=async event=>{
      event.preventDefault()
      const button=form.querySelector('button[type=submit]')
      const error=form.querySelector('[role=alert]')
      if(button.disabled)return
      button.disabled=true
      error.textContent=''
      try { await submit(Object.fromEntries(new FormData(form))) }
      catch(e){error.textContent=e.message}
      finally {button.disabled=false}
    }
  }
  const labels={accepted:'Заказ принят',packing:'Собираем заказ',shipped:'Передан в СДЭК',
    transit:'В пути',ready:'Готов к выдаче',delivered:'Получен',cancelled:'Отменён'}
  const dateLabel = at=>new Date(at).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'})
  function loadProfile(show) {
    root.innerHTML='<h1>Личный кабинет</h1><div aria-busy="true"></div>'
    const holder=root.lastChild
    api('me').then(profile=>{
      if(!holder.isConnected)return
      show(profile)
      document.title=(root.querySelector('h1')?.textContent || 'Личный кабинет')+' — VELUM'
    }).catch(e=>{
      if(holder.isConnected)holder.outerHTML='<p role="alert">'+esc(e.message)+'</p>'
      else console.error(e)
    })
  }
  function account(){
    loadProfile(({user,orders,rate,balance,pending})=>{
      const archive=params.has('archive')
      const signup=route==='register'
      const next=params.get('next')==='checkout'
      const rows=orders.filter(o=>o.archived===archive)
      const historyList=`
        <div class="vp-between"><h2>Мои заказы</h2>
          ${link(archive?'orders':'orders?archive=1',archive?'Все заказы':'Архив','vp-link')}</div>
        <div class="member-orders">${rows.map(o=>`
          <a class="member-order" href="#/order/${o.id}">
            <span><strong>Заказ № ${o.id}</strong><small>${dateLabel(o.created)}</small></span>
            <span class="member-status">${labels[o.status]}</span><strong>${money(o.amount)} ↗</strong>
          </a>`).join('') || (archive?'<p>Архив пуст</p>':'<p>У вас пока нет заказов.</p>'+link('catalog','Открыть каталог'))}</div>`
      if(!user){
        root.innerHTML=`<section class="member-auth">
          <h1>Личный кабинет</h1>
          <form class="vp-form vp-box">
            <div class="member-tabs">
            ${link('login'+(next?'?next=checkout':''),'Вход',signup?'':'active')}
            ${link('register'+(next?'?next=checkout':''),'Регистрация',signup?'active':'')}</div>
            <button type="button" class="member-google" disabled>
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.55 0 6.74 1.22 9.25 3.62l6.9-6.9A23.18 23.18 0 0 0 24 0C14.62 0 6.51 5.38 2.56 13.22l8.03 6.23C12.46 13.75 17.76 9.5 24 9.5Z"/>
                <path fill="#4285F4" d="M47.5 24.55c0-1.64-.15-3.22-.42-4.73H24v9.1h13.18a11.26 11.26 0 0 1-4.89 7.39l7.84 6.08C44.73 38.15 47.5 31.95 47.5 24.55Z"/>
                <path fill="#FBBC05" d="M10.59 28.55a14.8 14.8 0 0 1 0-9.1l-8.03-6.23a24 24 0 0 0 0 21.56Z"/>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 16.13-5.61l-7.84-6.08A14.7 14.7 0 0 1 24 38.5c-6.24 0-11.54-4.25-13.41-9.95l-8.03 6.23C6.51 42.62 14.62 48 24 48Z"/>
              </svg>
              Продолжить с Google
            </button>
            <div class="member-divider">или</div>
            ${signup?'<label>Имя<input name="name" autocomplete="given-name" maxlength="80" required></label>':''}
            <label>Электронная почта<input type="email" name="email" autocomplete="username" maxlength="254" required></label>
            <label>Пароль<input type="password" name="password" autocomplete="${signup?'new':'current'}-password" minlength="10" maxlength="128" required>${signup?'<small>Минимум 10 символов</small>':''}</label>
            ${signup?consent:''}
            ${orders.length?'<label><input type="checkbox" name="transfer">Добавить гостевые заказы с этого устройства в кабинет</label>':''}
            <div role="alert"></div><button class="vp-btn" type="submit">${signup?'Зарегистрироваться':'Войти'}</button>
          </form></section>${orders.length?historyList:''}`
        submitForm(root.querySelector('form'), async data=>{
          await api(signup?'register':'login',{...data,consent:signup,transfer:!!data.transfer})
          goto(next?'checkout':'orders')
        })
        return
      }
      root.innerHTML=`<div class="vp-between"><h1>Личный кабинет</h1>
        <button id="member-out" class="vp-btn soft">Выйти</button></div>
        <p class="member-name">${esc(user.name)} · ${esc(user.email)}</p>
        <section class="member-bonus">
          <div>Баланс баллов<strong>${fmt(balance)}</strong></div>
          <div>После получения заказов<strong>+${fmt(pending)}</strong></div>
          <div>Кешбэк на следующий заказ<strong>${rate}%</strong></div>
          ${link('bonus','Условия ↗','vp-link')}
        </section><div role="alert"></div>${historyList}`
      $('#member-out').onclick=async()=>{
        try {await api('logout',{}); goto('login')}
        catch(e){root.querySelector('[role=alert]').textContent=e.message}
      }
    })
  }
  function order() {
    loadProfile(({user,orders})=>{
      const item=orders.find(o=>o.id===id)
      if(!item && !user)return goto('login')
      if(!item)return missing()
      orderDetails(item)
    })
  }
  function orderDetails(item){
    const r=item.recipient
    root.innerHTML=`${crumb('Заказ')}
      <h1>Заказ № ${item.id}</h1>
      <div class="vp-split">
        <section class="vp-box">
          <h2>Состав заказа</h2>${summary(item.items)}
          ${item.rate && item.status!=='cancelled'?`<p>Кешбэк ${item.rate}% · +${fmt(item.points)} баллов ${item.status==='delivered'?'начислено':'после получения'}</p>`:''}
          <div class="vp-row"><button id="vp-repeat" class="vp-btn">Повторить заказ</button>
          ${link('orders','Мои заказы','vp-btn soft')}</div>
        </section>
        <section class="vp-box member-shipment">
          <div class="vp-between"><h2>${labels[item.status]}</h2><button class="vp-link" id="member-update">Обновить</button></div>
          <p>Пункт выдачи СДЭК · ${esc(r.city)}, ${esc(r.point)}</p>
          <p>${esc(r.name)} · ${esc(r.phone)}</p>
          ${item.tracking?`<a class="vp-btn" target="_blank" rel="noreferrer" href="https://www.cdek.ru/ru/tracking?order_id=${encodeURIComponent(item.tracking)}">Отследить в СДЭК · ${esc(item.tracking)} ↗</a>`:''}
          <ol>${item.events.map(event=>`<li>${labels[event.status]}${event.place?' · '+esc(event.place):''}<small>${dateLabel(event.at)}</small></li>`).join('')}</ol>
          <button id="member-archive" class="vp-link">${item.archived?'Вернуть из архива':'В архив'}</button><div role="alert"></div>
        </section>
      </div>`
    $('#member-update').onclick=order
    $('#member-archive').onclick=async()=>{
      try {await api('archive',{id:item.id,archive:!item.archived});goto('orders')}
      catch(e){root.querySelector('[role=alert]').textContent=e.message}
    }
    $('#vp-repeat').onclick = () => {
      title.textContent = 'Повтор заказа'
      panel.replaceChildren()
      const eligible = []
      const proposed = new Map(bag)
      for (const [k, n, saved] of item.items) {
        const x = v(k),
          before = bag.get(k) || 0
        const label = saved || x
        el(panel, 'strong', '', label ? label.name + ' · ' + label.form + ' · ' + label.pack : k)
        if (
          !x ||
          !priced(x) ||
          (saved && ['name', 'form', 'pack', 'sku'].some((field) => saved[field] !== x[field]))
        ) {
          el(panel, 'p', '', 'Нужно уточнить вариант или цену. В корзину не добавится.')
          continue
        }
        eligible.push(k)
        proposed.set(k, before + n)
        el(
          panel,
          'p',
          '',
          (saved && saved.price !== priced(x) ? 'Было ' + money(saved.price) + ', сейчас ' : '') +
            price(x) +
            ' · В корзине ' +
            before +
            ' → ' +
            (before + n) +
            ' шт.',
        )
      }
      if (eligible.length) {
        el(panel, 'h3', '', 'В корзине будет товаров на ' + money(total([...proposed])))
        action(panel, 'vp-btn', 'Добавить в корзину', () => {
          for (const k of eligible) bag.set(k, proposed.get(k))
          syncBag()
          openScreen('cart')
        })
      }
      dialog.showModal()
    }
  }
  if (location.hash.startsWith('#/')) render()
})()
