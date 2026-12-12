import { boot, gsap, reduce, $, fmt, stills } from './core.js'

/* ---------- do the sums ---------- */
function sums() {
  const root = $('[data-sums]')
  if (!root) return
  const el = { seats: $('[data-seats]', root), hours: $('[data-sum-hours]', root), total: $('[data-sum-total]', root), rate: $('[data-sum-rate]', root) }
  const shown = { seats: 12, hours: 1056, total: 348, rate: 33 }
  let seats = 12
  let price = 29
  const paint = () => {
    el.seats.textContent = Math.round(shown.seats)
    el.hours.textContent = fmt(shown.hours, 0, true)
    el.total.textContent = fmt(shown.total, 0, true)
    el.rate.textContent = Math.round(shown.rate)
  }
  const update = () => {
    const hours = seats * 4 * 22
    const total = seats * price
    const to = { seats, hours, total, rate: (total / hours) * 100 }
    if (reduce) { Object.assign(shown, to); paint(); return }
    gsap.to(shown, { ...to, duration: 0.7, ease: 'power3.out', onUpdate: paint, overwrite: true })
  }
  root.querySelectorAll('[data-step]').forEach((b) => {
    b.addEventListener('click', () => { seats = Math.max(3, Math.min(240, seats + Number(b.dataset.step))); update() })
  })
  document.addEventListener('billing', (e) => { price = e.detail.yearly ? 23 : 29; update() })
}

boot(() => { stills(); sums() })
