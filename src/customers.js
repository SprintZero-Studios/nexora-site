import { boot, gsap, ScrollTrigger, reduce, $, $$, stills } from './core.js'

/* ---------- the camera timecode keeps running ---------- */
function timecode() {
  const el = $('[data-timecode]')
  if (!el || reduce) return
  let s = 22 * 3600 + 31 * 60 + 7
  const two = (n) => String(n).padStart(2, '0')
  setInterval(() => {
    if (document.hidden) return
    s = (s + 1) % 86400
    el.textContent = `Tue ${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
  }, 1000)
}

/* ---------- one night at Lumina fills in as you scroll ---------- */
function nightlog() {
  const root = $('[data-nightlog]')
  if (!root) return
  const items = $$('li', root)
  if (reduce) { items.forEach((li) => li.style.setProperty('--p', 1)); return }
  ScrollTrigger.create({
    trigger: root, start: 'top 85%', end: 'bottom 45%', scrub: 0.6,
    onUpdate: (self) => {
      const at = self.progress * items.length
      items.forEach((li, i) => li.style.setProperty('--p', Math.max(0, Math.min(1, at - i)).toFixed(3)))
    },
  })
  gsap.from(items, { opacity: 0, y: 18, duration: 0.8, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: root, start: 'top 88%' } })
}

/* ---------- 28 nights light up one by one ---------- */
function nights() {
  if (reduce) return
  $$('.nights').forEach((grid) => {
    const lit = $$('i', grid).filter((i) => i.className)
    const cls = lit.map((i) => i.className)
    lit.forEach((i) => { i.className = '' })
    ScrollTrigger.create({
      trigger: grid, start: 'top 88%', once: true,
      onEnter: () => lit.forEach((i, k) => gsap.delayedCall(0.2 + k * 0.035, () => { i.className = cls[k] })),
    })
  })
}

/* ---------- lobby board: the status lamps come on floor by floor ---------- */
function board() {
  const rows = $$('.board-row')
  if (!rows.length || reduce) return
  gsap.from(rows.map((r) => $('em', r)), { opacity: 0.15, duration: 0.5, stagger: { each: 0.12, from: 'end' }, ease: 'power2.out', scrollTrigger: { trigger: '.board', start: 'top 75%' } })
}

boot(() => { stills(); timecode(); nightlog(); nights(); board() })
