// Shared behaviour for every page: smooth scroll, the page clock, nav theme,
// reveals, split headings, magnetic buttons, counters, menu, accordion, forms.
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'
import { initSky } from './sky.js'
import { filmFrom } from './gl.js'

gsap.registerPlugin(ScrollTrigger, SplitText)

export { gsap, ScrollTrigger, SplitText }
export const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
export const $ = (s, el = document) => el.querySelector(s)
export const $$ = (s, el = document) => [...el.querySelectorAll(s)]
export let lenis = null

const pad = (n) => String(n).padStart(2, '0')
export const clockText = (hour) => {
  const h = ((hour % 24) + 24) % 24
  let hh = Math.floor(h); let mm = Math.floor((h - hh) * 60 + 1e-6)
  if (mm === 60) { mm = 0; hh = (hh + 1) % 24 }
  return `${pad(hh)}:${pad(mm)}`
}

/* ---------- page clock ---------- */
let marks = []
let hourNow = 18
export const getHour = () => hourNow
function measure() {
  marks = $$('[data-hour]').map((el) => {
    const r = el.getBoundingClientRect()
    return { el, hour: Number(el.dataset.hour), top: r.top + window.scrollY, h: r.height, day: (el.closest('.day, .night') || el).classList.contains('day'), flip: el.dataset.navFlip ? Number(el.dataset.navFlip) : null }
  })
}
function tick() {
  if (!marks.length) return
  const y = window.scrollY + window.innerHeight * 0.45
  let i = 0
  while (i < marks.length - 1 && y >= marks[i + 1].top) i++
  const a = marks[i]; const b = marks[i + 1]
  hourNow = b ? a.hour + (b.hour - a.hour) * Math.max(0, Math.min(1, (y - a.top) / (b.top - a.top))) : a.hour
  const text = clockText(hourNow)
  $$('[data-clock]').forEach((el) => { if (el.textContent !== text) el.textContent = text })

  // nav colours follow whatever sits under the bar
  const ny = window.scrollY + 40
  let j = -1
  for (let k = 0; k < marks.length; k++) if (ny >= marks[k].top) j = k
  let theme = document.body.dataset.page === 'pricing' ? 'day' : 'night'
  if (j >= 0) {
    const m = marks[j]
    const inside = j < marks.length - 1 || ny < m.top + m.h
    if (inside) {
      const flipped = m.flip !== null && (ny - m.top) / m.h > m.flip && ny < m.top + m.h
      theme = m.day !== flipped ? 'day' : 'night'
    }
    else theme = 'night' // footer
  }
  if (document.body.dataset.nav !== theme) document.body.dataset.nav = theme

  // hour rail
  $$('.rail a').forEach((a, k) => a.classList.toggle('is-on', railIndex[k] === i))
}
let railIndex = []
function buildRail() {
  const rail = $('.rail')
  if (!rail) return
  railIndex = []
  marks.forEach((m, i) => {
    if (!m.el.dataset.label) return
    const a = document.createElement('a')
    a.href = `#${m.el.id}`
    a.innerHTML = `<span>${clockText(m.hour)} · ${m.el.dataset.label}</span><i></i>`
    a.setAttribute('aria-label', `${clockText(m.hour)}, ${m.el.dataset.label}`)
    rail.append(a)
    railIndex.push(i)
  })
}

/* ---------- pieces ---------- */
function smooth() {
  if (reduce) return
  lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, anchors: false })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
}

function anchors() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]')
    if (!a) return
    const href = a.getAttribute('href')
    const hash = href.startsWith('#') ? href : (href.startsWith('/#') && location.pathname === '/' ? href.slice(1) : null)
    if (!hash || hash === '#') { if (href === '#') e.preventDefault(); return }
    const target = document.getElementById(hash.slice(1))
    if (!target) return
    e.preventDefault()
    closeMenu()
    if (lenis) lenis.scrollTo(target, { offset: -10, duration: 1.4 })
    else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })
    history.replaceState(null, '', hash)
  })
}

function current() {
  const path = location.pathname.replace(/\/$/, '') || '/'
  $$('.nav-links a, .menu nav a').forEach((a) => {
    const href = a.getAttribute('href').replace(/\/$/, '')
    if (href === path && path !== '/') a.setAttribute('aria-current', 'page')
  })
}

let closeMenu = () => {}
function menu() {
  const btn = $('.burger'); const panel = $('#menu')
  if (!btn || !panel) return
  const set = (open) => {
    btn.setAttribute('aria-expanded', String(open))
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
    panel.hidden = !open
    document.body.classList.toggle('menu-open', open)
    if (lenis) open ? lenis.stop() : lenis.start()
    document.documentElement.style.overflow = open ? 'hidden' : ''
    if (open && !reduce) gsap.from('#menu nav a, #menu .btn', { y: 40, opacity: 0, duration: 0.7, stagger: 0.06, ease: 'power3.out' })
  }
  closeMenu = () => { if (!panel.hidden) set(false) }
  btn.addEventListener('click', () => set(panel.hidden))
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu() })
  window.addEventListener('resize', () => { if (window.innerWidth > 1080) closeMenu() })
}

function splits(scope = document) {
  $$('[data-split]', scope).forEach((el) => {
    if (reduce) { el.style.visibility = 'visible'; return }
    const hero = !!el.closest('.hero, .page-head')
    SplitText.create(el, {
      type: 'lines', mask: 'lines', linesClass: 'line', autoSplit: true,
      onSplit(self) {
        el.style.visibility = 'visible'
        return gsap.from(self.lines, {
          yPercent: 112, duration: 1.1, stagger: 0.09, ease: 'power4.out',
          delay: hero ? 0.15 : 0,
          scrollTrigger: hero ? undefined : { trigger: el, start: 'top 88%', once: true },
        })
      },
    })
  })
}

function reveals() {
  if (reduce) return
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 92%', once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, stagger: 0.09, ease: 'power3.out', overwrite: true, clearProps: 'transform' }),
  })
}

function magnetic() {
  if (!fine || reduce) return
  $$('[data-magnetic]').forEach((el) => {
    const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' })
    const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' })
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      x((e.clientX - r.left - r.width / 2) * 0.22); y((e.clientY - r.top - r.height / 2) * 0.3)
    })
    el.addEventListener('pointerleave', () => { x(0); y(0) })
  })
}

export function fmt(n, dec = 0, sep = false) {
  const s = n.toFixed(dec)
  return sep ? Number(s).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : s
}
function counters() {
  $$('[data-count]').forEach((el) => {
    const to = Number(el.dataset.count); const dec = Number(el.dataset.dec || 0); const sep = 'sep' in el.dataset
    if (reduce) return
    const o = { v: 0 }
    el.textContent = fmt(0, dec, sep)
    gsap.to(o, {
      v: to, duration: 1.8, ease: 'power2.out',
      onUpdate: () => { el.textContent = fmt(o.v, dec, sep) },
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    })
  })
}

function accordion() {
  $$('[data-faq]').forEach((root) => {
    const qs = $$('.faq-q', root)
    qs.forEach((q) => q.addEventListener('click', () => {
      const open = q.getAttribute('aria-expanded') === 'true'
      qs.forEach((o) => o.setAttribute('aria-expanded', 'false'))
      q.setAttribute('aria-expanded', String(!open))
      setTimeout(() => ScrollTrigger.refresh(), 650)
    }))
  })
}

function billing() {
  $$('[data-billing]').forEach((root) => {
    const pill = $('.seg-pill', root); const btns = $$('button', root)
    const place = () => {
      const on = btns.find((b) => b.getAttribute('aria-pressed') === 'true')
      pill.style.width = `${on.offsetWidth}px`
      pill.style.transform = `translateX(${on.offsetLeft - 4}px)`
    }
    place(); window.addEventListener('resize', place)
    if (document.fonts) document.fonts.ready.then(place)
    btns.forEach((b) => b.addEventListener('click', () => {
      btns.forEach((o) => o.setAttribute('aria-pressed', String(o === b)))
      place()
      const y = b.dataset.period === 'y'
      $$('[data-price]').forEach((el) => {
        const to = Number(y ? el.dataset.y : el.dataset.m); const o = { v: Number(el.textContent) }
        gsap.to(o, { v: to, duration: reduce ? 0 : 0.6, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(o.v) } })
      })
      $$('[data-bill]').forEach((el) => { el.textContent = y ? 'Billed $276 a year' : 'Billed monthly' })
      $$('[data-night]').forEach((el) => { el.textContent = y ? '76' : '95' })
      document.dispatchEvent(new CustomEvent('billing', { detail: { yearly: y } }))
    }))
  })
}

function signup() {
  $$('[data-signup]').forEach((form) => form.addEventListener('submit', (e) => {
    e.preventDefault()
    const input = $('input', form)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) {
      input.focus()
      if (!reduce) gsap.fromTo(form, { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1,0.3)' })
      return
    }
    form.closest('.cta, .dawn, section').classList.add('is-done')
  }))
}

function footWord() {
  const word = $('.foot-word')
  if (!word || reduce) return
  const letters = $$('span', word)
  ScrollTrigger.create({
    trigger: word, start: 'top 85%',
    onEnter: () => letters.forEach((l, i) => {
      gsap.delayedCall(i * 0.12, () => l.classList.add('is-lit'))
      gsap.delayedCall(0.9 + i * 0.12, () => l.classList.remove('is-lit'))
    }),
  })
  gsap.from(word, { yPercent: 30, ease: 'none', scrollTrigger: { trigger: word, start: 'top bottom', end: 'bottom bottom', scrub: true } })
}

function trailer() {
  const dlg = $('[data-trailer-dialog]')
  if (!dlg) return
  const video = $('video', dlg)
  const close = () => { video.pause(); dlg.close() }
  $$('[data-trailer]').forEach((b) => b.addEventListener('click', () => {
    dlg.showModal(); video.currentTime = 0; video.play().catch(() => {})
  }))
  $('.trailer-close', dlg).addEventListener('click', close)
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close() })
  dlg.addEventListener('close', () => video.pause())
}

/** Stills that are not driven by a page script get a living canvas too. */
export function stills(skip = []) {
  const made = new Map()
  $$('[data-film]').forEach((host) => {
    if (skip.includes(host)) return
    made.set(host, filmFrom(host, { static: reduce }))
  })
  return made
}

function loader() {
  const el = $('.loader')
  if (!el) return Promise.resolve()
  if (reduce) { el.remove(); return Promise.resolve() }
  return new Promise((resolve) => {
    const cells = $$('i:not(.c)', el)
    gsap.timeline({ onComplete: () => { el.remove(); } })
      .to(cells, { backgroundColor: '#FFC940', duration: 0.18, stagger: { each: 0.045, from: 'random' } })
      .add(resolve, '+=0.05')
      .to(el, { yPercent: -100, duration: 0.8, ease: 'power4.inOut' }, '<')
  })
}

export async function boot(page) {
  document.documentElement.classList.add('js')
  smooth(); anchors(); current(); menu()
  const fonts = document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1800))]) : Promise.resolve()
  await fonts
  measure(); buildRail(); tick()
  window.addEventListener('scroll', tick, { passive: true })
  ScrollTrigger.addEventListener('refresh', () => { measure(); tick() })
  initSky(getHour, reduce)
  if (page) page()
  accordion(); billing(); signup(); trailer(); counters(); magnetic()
  await loader()
  splits(); reveals(); footWord()
  ScrollTrigger.refresh()
}
