import { boot, gsap, ScrollTrigger, SplitText, reduce, fine, $, $$, clockText, fmt, stills } from './core.js'
import { filmFrom, small } from './gl.js'

/* ---------- 18:00 the film ---------- */
// t runs 0 (dusk, 18:02) → 1 (night, 02:14) → 2 (morning, 08:58)
const H = [18 + 2 / 60, 26 + 14 / 60, 32 + 58 / 60]
const tToHour = (t) => (t <= 1 ? H[0] + (H[1] - H[0]) * t : H[1] + (H[2] - H[1]) * (t - 1))
const hourToT = (h) => (h <= H[1] ? (h - H[0]) / (H[1] - H[0]) : 1 + (h - H[1]) / (H[2] - H[1]))
const CAPS = ['18:02 · Everyone’s gone. The work isn’t.', '02:14 · The agents are on shift', '08:58 · It’s handled. Four things need you.']
const HOLD = [3.6, 5.4, 4.6]
const DRIFT = [[0, 0.1], [0.92, 1.1], [1.9, 2]]

function hero() {
  const root = $('.hero')
  const host = $('.hero-media', root)
  const film = filmFrom(host, { start: 1, eager: true, static: reduce, smallFocus: 0.72, zoom: 1.06 })
  const cards = $$('.hcard', root)
  const cap = $('[data-scene-cap]', root)
  const track = $('.tl-track', root)
  const head = $('.tl-head', root)
  const time = $('[data-tl-time]', root)
  const count = $('[data-hcount]', root)
  const logRows = $$('.hlog li', root)
  const state = { t: DRIFT[1][0] }
  let scene = 1
  let auto = false
  let hold = null
  let counter = null

  logRows.forEach((li) => li.classList.add('is-in'))

  function apply() {
    const t = Math.max(0, Math.min(2, state.t))
    film.t = t
    const hour = tToHour(t)
    const pct = Math.max(0, Math.min(1, (hour - 18) / 15))
    const W = track.clientWidth
    head.style.transform = `translateX(${pct * W}px)`
    // keep the time label inside the track at either end
    const half = time.offsetWidth / 2
    const off = Math.max(half, Math.min(W - half, pct * W)) - pct * W
    time.style.transform = `translateX(calc(-50% + ${off.toFixed(1)}px))`
    const text = clockText(hour)
    time.textContent = text
    track.setAttribute('aria-valuenow', hour.toFixed(2))
    track.setAttribute('aria-valuetext', text)
    const near = Math.round(t)
    const on = Math.abs(t - near) < 0.3
    cards.forEach((c, i) => c.classList.toggle('is-on', on && i === near))
    if (near !== scene) { scene = near; cap.textContent = CAPS[scene] }
  }

  function enter(s) {
    if (s === 1 && !reduce) {
      logRows.forEach((li) => li.classList.remove('is-in'))
      logRows.forEach((li, i) => gsap.delayedCall(0.35 + i * 0.55, () => li.classList.add('is-in')))
      const o = { v: 604 }
      if (counter) counter.kill()
      counter = gsap.to(o, { v: 1031, duration: HOLD[1], ease: 'power1.out', onUpdate: () => { count.textContent = fmt(o.v, 0, true) } })
    }
  }

  // Each scene is held as a slow drift, so the clock keeps moving and the
  // film never freezes; then it travels to the next scene.
  function arrive(s) {
    if (!auto) return
    if (hold) hold.kill()
    const to = DRIFT[s][1]
    const left = Math.max(0.15, (to - state.t) / (to - DRIFT[s][0]))
    hold = gsap.to(state, {
      t: to, duration: HOLD[s] * Math.min(1, left), ease: 'none', onUpdate: apply,
      onComplete: () => {
        if (s === 2) {
          // dip to black, cut back to dusk
          gsap.to(film, { dim: 0, duration: 0.6, ease: 'power2.in', onComplete: () => {
            state.t = 0; apply(); enter(0)
            gsap.delayedCall(0.25, () => gsap.to(film, { dim: 1, duration: 0.9, ease: 'power2.out' }))
            arrive(0)
          } })
        } else go(s + 1, 3)
      },
    })
  }

  function go(s, dur = 1.6) {
    if (hold) hold.kill()
    gsap.killTweensOf(film)
    film.dim = 1
    gsap.to(state, {
      t: DRIFT[s][0], duration: reduce ? 0 : dur, ease: 'power2.inOut', overwrite: true, onUpdate: apply,
      onStart: () => gsap.delayedCall(dur * 0.55, () => enter(s)),
      onComplete: () => { apply(); arrive(s) },
    })
  }

  $$('[data-go]', root).forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.go))))

  // drag the timeline to scrub the night
  let dragging = false
  const scrub = (e) => {
    const r = track.getBoundingClientRect()
    const pct = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    state.t = Math.max(0, Math.min(2, hourToT(18 + pct * 15)))
    apply()
  }
  track.addEventListener('pointerdown', (e) => {
    dragging = true; track.setPointerCapture(e.pointerId)
    if (hold) hold.kill(); gsap.killTweensOf(state); gsap.killTweensOf(film); film.dim = 1
    scrub(e)
  })
  track.addEventListener('pointermove', (e) => { if (dragging) scrub(e) })
  const release = () => {
    if (!dragging) return
    dragging = false
    if (hold) hold.kill()
    hold = gsap.delayedCall(2.5, () => { const s = Math.round(state.t); if (Math.abs(state.t - s) < 0.1) arrive(s); else go(s, 1.2) })
  }
  track.addEventListener('pointerup', release)
  track.addEventListener('pointercancel', release)
  track.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    if (hold) hold.kill(); gsap.killTweensOf(state)
    state.t = Math.max(0, Math.min(2, state.t + (e.key === 'ArrowRight' ? 0.1 : -0.1)))
    apply()
  })

  window.addEventListener('resize', apply)
  apply()

  // only play while the hero is on screen
  new IntersectionObserver((es) => {
    const on = es[0].isIntersecting && !reduce
    if (on === auto && hold) return
    auto = on
    if (auto) { if (!dragging) arrive(Math.round(state.t)) } else if (hold) hold.kill()
  }, { threshold: 0.3 }).observe(root)
  if (!reduce) {
    gsap.to(host, { yPercent: 10, scale: 1.06, ease: 'none', scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: true } })
    gsap.to($('.hero-body', root), { yPercent: -6, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: root, start: '55% top', end: 'bottom top', scrub: true } })
  }
  return host
}

/* ---------- 18:30 the desk ---------- */
function desk() {
  const root = $('[data-desk]')
  if (!root) return
  const tags = $$('.tag', root)
  const order = [1, 2, 3, 0]
  ScrollTrigger.create({
    trigger: root, start: 'top 55%', end: 'bottom 55%',
    onUpdate: (self) => {
      order.forEach((idx, k) => tags[idx].classList.toggle('is-taken', self.progress > 0.14 + k * 0.2))
    },
  })
  tags.forEach((t) => t.addEventListener('click', () => t.classList.toggle('is-taken')))
}

/* ---------- 21:00 the shift ---------- */
function shift() {
  const host = $('[data-shift-film]')
  if (!host) return null
  const film = filmFrom(host, { static: reduce, zoom: 1.05 })
  const jobs = $$('.job')
  const time = $('[data-shift-time]')
  const cam = $('[data-shift-cam]')
  const dots = $$('.shift-dots i')
  const state = { t: 0 }
  let active = 0
  const activate = (i) => {
    if (i === active && jobs[i].classList.contains('is-on')) return
    active = i
    jobs.forEach((j, k) => j.classList.toggle('is-on', k === i))
    dots.forEach((d, k) => d.classList.toggle('is-on', k === i))
    cam.textContent = jobs[i].dataset.cam
    gsap.to(state, { t: i, duration: reduce ? 0 : 1.5, ease: 'power2.inOut', overwrite: true, onUpdate: () => { film.t = state.t } })
    if (reduce) { time.textContent = jobs[i].dataset.time; return }
    gsap.to(time, { opacity: 0, y: -10, duration: 0.25, ease: 'power2.in', onComplete: () => {
      time.textContent = jobs[i].dataset.time
      gsap.fromTo(time, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' })
    } })
  }
  jobs.forEach((job, i) => {
    ScrollTrigger.create({ trigger: job, start: 'top 58%', end: 'bottom 58%', onToggle: (self) => { if (self.isActive && !small()) activate(i) } })
    const bars = $$('.bars i', job)
    if (bars.length && !reduce) gsap.from(bars, { scaleY: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: job, start: 'top 60%', once: true } })
    const rows = $$('.ui-row, .ui-notes > div, .ui-table tbody tr', job)
    if (rows.length && !reduce) gsap.from(rows, { opacity: 0, x: 18, duration: 0.7, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: job, start: 'top 62%', once: true } })
  })
  return host
}

/* ---------- 04:30 the handover ---------- */
function handover() {
  const chips = $$('[data-chips] i')
  if (chips.length) {
    ScrollTrigger.create({
      trigger: chips[0], start: 'top 88%', once: true,
      onEnter: () => chips.slice(0, 3).forEach((c, i) => gsap.delayedCall(reduce ? 0 : 0.4 + i * 0.35, () => c.classList.add('is-on'))),
    })
  }
  const typed = $('[data-typed]')
  if (typed) {
    const text = typed.dataset.typed
    if (reduce) { typed.textContent = text; return }
    typed.textContent = ''
    ScrollTrigger.create({
      trigger: typed, start: 'top 85%', once: true,
      onEnter: () => {
        const o = { n: 0 }
        gsap.to(o, { n: text.length, duration: text.length * 0.035, ease: 'none', delay: 0.5, onUpdate: () => { typed.textContent = text.slice(0, Math.round(o.n)) } })
      },
    })
  }
}

/* ---------- 05:15 the audit log ---------- */
const FEED = [
  ['Reports', 'Drafted “Weekly ops report”', 0],
  ['Inbox', 'Reply to Lumina about renewal', 1],
  ['Pipeline', 'Updated 17 contacts in HubSpot', 0],
  ['Meetings', 'Posted summary to #sales', 0],
  ['Inbox', 'Filed 14 receipts to Finance', 0],
  ['Pipeline', 'Flagged Orbitly as at risk', 0],
  ['Inbox', 'Quote to Helix, new pricing', 1],
  ['Meetings', 'Wrote up “Ops weekly”, 6 lines', 0],
  ['Reports', 'Pulled pipeline numbers from CRM', 0],
  ['Inbox', 'Intro email to Stackwise legal', 1],
]
function audit() {
  const root = $('[data-audit]')
  if (!root) return
  const rows = $('.audit-rows', root)
  const sw = $('.switch', root)
  sw.addEventListener('click', () => sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true')))
  if (reduce) return
  let n = 5
  let secs = 2 * 3600 + 16 * 60 + 12
  let timer = null
  const stamp = () => { secs += 18 + Math.floor(Math.random() * 30); const h = Math.floor(secs / 3600); const m = Math.floor((secs % 3600) / 60); const s = secs % 60; return [h, m, s].map((x) => String(x).padStart(2, '0')).join(':') }
  const push = () => {
    const [who, what, outside] = FEED[n % FEED.length]; n++
    const waits = outside && sw.getAttribute('aria-checked') === 'true'
    const row = document.createElement('div')
    row.className = `audit-row${waits ? ' waits' : ''}`
    row.innerHTML = `<time>${stamp()}</time><b>${who}</b><span>${what}</span><em>${waits ? 'Waits for you' : (outside ? 'Sent' : 'Auto')}</em>`
    rows.append(row)
    gsap.from(row, { opacity: 0, duration: 0.5 })
    gsap.to(rows.children, { y: -52, duration: 0.6, ease: 'power3.inOut', onComplete: () => { rows.firstElementChild.remove(); gsap.set(rows.children, { y: 0 }) } })
  }
  ScrollTrigger.create({
    trigger: root, start: 'top 85%', end: 'bottom 10%',
    onToggle: (self) => { clearInterval(timer); if (self.isActive) timer = setInterval(push, 2300) },
  })
}

/* ---------- 06:00 the building ---------- */
function facade() {
  const canvas = $('[data-facade]')
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const COLORS = ['#FFC940', '#FFE08A', '#8A6A1C']
  let cols = 0; let rows = 0; let cell = 0; let gap = 0; let wins = []; let W = 0; let Hh = 0
  let progress = reduce ? 1 : 0; let visible = false; let mx = -999; let my = -999; let raf = 0
  let seed = 7
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 }

  const build = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    W = canvas.clientWidth; Hh = canvas.clientHeight
    canvas.width = W * dpr; canvas.height = Hh * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    cols = Math.max(14, Math.round(W / (W < 700 ? 26 : 40)))
    gap = W < 700 ? 4 : 7
    cell = (W - gap * (cols - 1)) / cols
    const rh = cell * 1.28
    rows = Math.max(4, Math.floor((Hh + gap) / (rh + gap)))
    seed = 7; wins = []
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // lower floors light first and more often
        const depth = r / (rows - 1)
        const th = rnd() * 1.25 - depth * 0.35 + 0.18
        wins.push({ x: c * (cell + gap), y: Hh - (rows - r) * (rh + gap) + gap, w: cell, h: rh, th, color: COLORS[rnd() < 0.6 ? 0 : rnd() < 0.6 ? 1 : 2], v: 0, ph: rnd() * 6.28 })
      }
    }
  }
  const draw = (now) => {
    raf = visible ? requestAnimationFrame(draw) : 0
    ctx.clearRect(0, 0, W, Hh)
    const t = now / 1000
    for (const w of wins) {
      let target = w.th < progress * 0.78 ? 1 : 0
      const dx = w.x + w.w / 2 - mx; const dy = w.y + w.h / 2 - my
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d < 150) target = Math.max(target, 1 - d / 150)
      w.v += (target - w.v) * 0.09
      ctx.globalAlpha = 1
      ctx.fillStyle = '#0E1424'
      ctx.beginPath(); ctx.roundRect(w.x, w.y, w.w, w.h, 2); ctx.fill()
      if (w.v > 0.01) {
        ctx.globalAlpha = w.v * (0.86 + 0.14 * Math.sin(t * 1.3 + w.ph))
        ctx.fillStyle = w.color
        ctx.beginPath(); ctx.roundRect(w.x, w.y, w.w, w.h, 2); ctx.fill()
      }
    }
    ctx.globalAlpha = 1
  }
  build()
  new ResizeObserver(build).observe(canvas)
  ScrollTrigger.create({
    trigger: canvas, start: 'top 95%', end: 'bottom 55%',
    onUpdate: (self) => { if (!reduce) progress = self.progress },
    onToggle: (self) => { visible = self.isActive; if (visible && !raf) raf = requestAnimationFrame(draw) },
  })
  ScrollTrigger.create({ trigger: canvas, start: 'top bottom', end: 'bottom top', onToggle: (self) => { visible = self.isActive; if (visible && !raf) raf = requestAnimationFrame(draw) } })
  if (fine) {
    canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top })
    canvas.addEventListener('pointerleave', () => { mx = my = -999 })
  }
}

/* ---------- 07:30 morning people ---------- */
function quotes() {
  const el = $('[data-quote]')
  if (!el) return
  const tabs = $$('.quote-tab')
  let i = 0; let timer = null; let split = null
  const show = (k, user) => {
    if (k === i && split) return
    i = k
    tabs.forEach((t, n) => t.setAttribute('aria-selected', String(n === k)))
    const text = tabs[k].dataset.q
    if (reduce) { el.textContent = text; return }
    if (split) split.revert()
    el.textContent = text
    split = SplitText.create(el, { type: 'lines', mask: 'lines' })
    gsap.from(split.lines, { yPercent: 110, duration: 0.9, stagger: 0.08, ease: 'power4.out' })
    if (user) { clearInterval(timer); timer = null }
  }
  tabs.forEach((t, k) => t.addEventListener('click', () => show(k, true)))
  if (reduce) return
  ScrollTrigger.create({
    trigger: el, start: 'top 80%', end: 'bottom top',
    onEnter: () => { split = SplitText.create(el, { type: 'lines', mask: 'lines' }); gsap.from(split.lines, { yPercent: 110, duration: 1, stagger: 0.09, ease: 'power4.out' }) },
    onToggle: (self) => { clearInterval(timer); if (self.isActive) timer = setInterval(() => show((i + 1) % tabs.length), 6500) },
  })
}

/* ---------- 08:00: daylight slides over the blue hour as one sheet ---------- */
function curtain() {
  const people = $('#people'); const sheet = $('#pricing')
  if (!people || !sheet || reduce) return
  ScrollTrigger.create({ trigger: people, start: 'bottom bottom', endTrigger: sheet, end: 'top top', pin: true, pinSpacing: false, anticipatePin: 1 })
  gsap.to('.people-dim', { opacity: 0.55, ease: 'none', scrollTrigger: { trigger: sheet, start: 'top bottom', end: 'top top', scrub: true } })
  gsap.to('#people > .wrap', { yPercent: -8, ease: 'none', scrollTrigger: { trigger: sheet, start: 'top bottom', end: 'top top', scrub: true } })
}

boot(() => {
  const a = hero()
  const b = shift()
  stills([a, b].filter(Boolean))
  desk(); handover(); audit(); facade(); quotes(); curtain()
})
