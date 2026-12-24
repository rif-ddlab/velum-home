// One entrance per element. Content stays visible without JS or motion support.
;(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  if (reduced.matches || !window.IntersectionObserver || !Element.prototype.animate) return

  const active = new Map()
  const pending = new Map()
  let observer
  const heroObserver = new IntersectionObserver(enter)
  function release(node) {
    pending.delete(node)
    heroObserver.unobserve(node)
    observer.unobserve(node)
    node.removeAttribute('data-awaiting-entry')
  }

  function enter(entries) {
    const groups = new Map()
    for (const {target, isIntersecting, boundingClientRect: rect} of entries) {
      if (!isIntersecting || !pending.has(target)) continue
      const type = pending.get(target)
      release(target)
      if (rect.bottom <= 0 || target.matches(':focus-within') || reduced.matches) continue
      const parent = target.parentElement
      const index = groups.get(parent) || 0
      groups.set(parent, index + 1)
      const small = innerWidth < 740
      const distance = small ? 14 : 26
      const start = {
        heading: {translate: '0 '+distance+'px', clipPath: 'inset(0 0 42% 0)'},
        card: {translate: '0 '+distance+'px', scale: '.975'},
        photo: {scale: '.95'},
        text: {translate: '0 '+distance*.65+'px'},
      }[type]
      const end = {opacity:1}
      if (start.translate) end.translate = '0 0'
      if (start.scale) end.scale = '1'
      if (start.rotate) end.rotate = '0deg'
      if (start.clipPath) end.clipPath = 'inset(-10%)'
      const animation = target.animate([{opacity:0,...start}, end], {
        duration: type==='photo' ? 1400 : type==='text' ? 950 : 1200,
        delay: Math.min(index,3)*(small ? 95 : 135),
        easing:'cubic-bezier(.32,.08,.2,1)', fill:'backwards'
      })
      active.set(target,animation)
      animation.onfinish = animation.oncancel = () => active.delete(target)
    }
  }

  // IntersectionObserver percentages resolve against width, even vertically.
  // Use the actual viewport height and keep the last screen reachable.
  let inset
  function measure() {
    const next = Math.min(190, Math.round(innerHeight * .22))
    if (inset === next) return
    inset = next
    observer?.disconnect()
    observer = new IntersectionObserver(enter, {rootMargin:'0px 0px -'+inset+'px 0px'})
    for (const node of pending.keys()) {
      if (!node.closest('.hero')) observer.observe(node)
    }
  }
  // Reveal from below the viewport without moving the layout or scaling its contents.
  const panels = new Set(document.querySelectorAll('#collections,#personal,.support,#footer'))
  const clamp = value => Math.max(0, Math.min(1,value))
  const smooth = value => value*value*(3-2*value)
  const starts = new Map()
  let frame = 0

  function finish(panel) {
    panels.delete(panel)
    starts.delete(panel)
    panel.style.removeProperty('clip-path')
    panel.style.removeProperty('--entry-opacity')
    if (!panels.size) {
      window.removeEventListener('scroll',schedule)
      window.removeEventListener('resize',schedule)
      sizes.disconnect()
      cancelAnimationFrame(frame)
    }
  }

  function expand() {
    frame = 0
    const height = innerHeight
    const bounds = Array.from(panels, panel => [panel,panel.getBoundingClientRect()])
    for (const [panel,rect] of bounds) {
      if (!rect.height) continue
      const shown = height - rect.top
      const threshold = Math.min(height*.2, rect.height*.4)
      // No exposed sliver at rest. Once triggered, complete the reveal even
      // if the user stops scrolling immediately.
      if (shown < threshold) {
        starts.delete(panel)
        panel.style.clipPath = 'inset(100% 0 0)'
        continue
      }
      if (shown >= height*.65 || reduced.matches) {
        finish(panel)
        continue
      }
      const now = performance.now()
      if (!starts.has(panel)) starts.set(panel, {time:now, offset:shown})
      const {time,offset} = starts.get(panel)
      const progress = clamp((now-time)/1150)
      if (progress === 1) {
        finish(panel)
        continue
      }
      const side = Math.min(128,rect.width*.23,height*.14)
      const top = offset*(1-smooth(clamp(progress/.68)))
      const spread = smooth(clamp((progress-.2)/.8))
      const x = (rect.width-side)*(1-spread)/2
      const radius = side*.24
      panel.style.clipPath = 'inset('+top+'px '+x+'px 0 round '+radius+'px '+radius+'px 0 0)'
      panel.style.setProperty('--entry-opacity',smooth(clamp((progress-.55)/.45)))
      schedule()
    }
  }

  function schedule() {
    if (!frame && panels.size) frame = requestAnimationFrame(expand)
  }
  const sizes = new ResizeObserver(schedule)
  for (const panel of panels) sizes.observe(panel)
  window.addEventListener('scroll',schedule,{passive:true})
  window.addEventListener('resize',schedule)
  expand()

  measure()
  window.addEventListener('resize',measure)
  function watch(selector,type) {
    document.querySelectorAll(selector).forEach(node => {
      pending.set(node,type)
      node.setAttribute('data-awaiting-entry','')
      const trigger = node.closest('.hero') ? heroObserver : observer
      trigger.observe(node)
    })
  }
  watch('.copy h1,#topics .section-top h2,.process-head h2,.bundle h2,.faq-nav h2','heading')
  watch('.copy p,.copy .actions,.bundle p,.bundle .pill,.questions details','text')
  watch('.sample,.perks > button,.topic,.process,.terms article,.final-pick','card')
  watch('.feature figure','photo')

  function revealFocused(event) {
    for (let node=event.target;node;node=node.parentElement) {
      if (panels.has(node)) finish(node)
      if (pending.has(node)) release(node)
    }
    for (const [node,animation] of active) {
      if (node.contains(event.target)) animation.cancel()
    }
  }
  document.addEventListener('focusin',revealFocused)
  document.addEventListener('pointerdown',revealFocused,{passive:true})
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return
    for (const panel of panels) finish(panel)
    window.removeEventListener('resize',measure)
    for (const node of pending.keys()) release(node)
    heroObserver.disconnect()
    observer.disconnect()
    for (const animation of active.values()) animation.cancel()
  })
})()
