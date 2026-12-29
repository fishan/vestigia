import { RATES, plan } from './money.js'

const calc = document.querySelector('.calc')
const words = JSON.parse(calc.dataset.words)
const language = document.documentElement.lang
const number = (x) => new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(x)
const euro = (x) => new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(x) ? 0 : 2 }).format(x)
const percent = (x) => new Intl.NumberFormat(language, { style: 'percent' }).format(x)
const range = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)

// Small and large archives, and small and large sums, are equally easy to reach.
const HOURS = [10, 20, 33, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000]
const STEPS = {
  hours: { both: HOURS },
  amount: { month: range(3, 50, 1), once: [10, 20, 30, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000] },
  years: { both: range(1, 30, 1) },
  family: { month: range(0, 20, 1), once: [0, 10, 20, 30, 50, 75, 100, 150, 200, 300, 400, 500] },
  others: { month: range(0, 20, 1), once: [0, 2, 5, 10, 20, 30, 50, 75, 100, 150, 200] },
}
const sliders = Object.fromEntries(Object.keys(STEPS).map((k) => [k, calc.querySelector(`[name=${k}]`)]))
/** Switching between the two ways of paying keeps what was chosen in the other one. */
const chosen = { hours: { both: 300 }, amount: { month: 5, once: 100 }, years: { both: 5 }, family: { month: 0, once: 0 }, others: { month: 0, once: 0 } }
const once = () => calc.querySelector('[name=how]:checked').value === 'once'
const kind = (k) => (STEPS[k].both ? 'both' : once() ? 'once' : 'month')
const place = (selector, text) => { calc.querySelector(selector).textContent = text }

function setUp() {
  for (const [k, slider] of Object.entries(sliders)) {
    const steps = STEPS[k][kind(k)]
    slider.max = steps.length - 1
    slider.value = steps.indexOf(chosen[k][kind(k)])
  }
  calc.querySelector('.years').hidden = once()
}

function show() {
  const v = Object.fromEntries(Object.keys(STEPS).map((k) => [k, chosen[k][kind(k)]]))
  const p = plan({ ...v, once: once() })
  const each = (x) => `${euro(x)} ${once() ? words.one : words.month}`
  const hours = `${number(v.hours)} ${words.hour}`
  const gb = `${number(p.gb)} ${words.gb}`
  const says = { hours: `${hours} = ${gb}`, amount: each(v.amount), years: number(v.years), family: each(v.family), others: each(v.others) }
  for (const [k, slider] of Object.entries(sliders)) {
    place(`[data-of=${k}]`, says[k])
    slider.setAttribute('aria-valuetext', says[k])
  }

  const parts = { work: p.work / p.payments, reserve: p.reserve / p.payments, family: v.family, others: v.others }
  const total = v.amount + v.family + v.others
  for (const [k, x] of Object.entries(parts)) {
    calc.querySelector(`.split .${k}`).style.flexGrow = x / total
    calc.querySelector(`.split .${k}`).hidden = !x
    place(`[data-part=${k}]`, euro(Math.round(x * 100) / 100))
  }
  place('[data-part=total]', each(total))

  // Beyond a hundred years a number would only pretend to know something.
  const years = p.horizon > 100 ? '> 100' : p.horizon < 1 ? '< 1' : number(Math.floor(p.horizon))
  place('[data-result=saved]', euro(p.reserve))
  place('[data-result=horizon]', years)
  place('[data-result=family]', number(p.familyHours))
  place('[data-result=people]', number(p.people))
  calc.querySelector('.level').value = Math.min(1, p.reserve / p.threshold)
  const status = calc.querySelector('.own')
  status.textContent = p.selfSustaining ? words.own : words.left.replace('{x}', euro(p.left))
  status.classList.toggle('yes', p.selfSustaining)

  const x = once() ? '' : ` × 12 × ${v.years}`
  const formula = {
    volume: `${hours} × ${number(RATES.gbPerHour)} ${words.gb} = ${gb}`,
    threshold: `${gb} × ${euro(RATES.self)} = ${euro(p.threshold)}`,
    saved: p.byShare ? `${euro(v.amount)}${x} × ${percent(RATES.share)} = ${euro(p.reserve)}` : p.reserve === p.threshold ? `${gb} × ${euro(RATES.self)} = ${euro(p.reserve)}` : euro(p.reserve),
    horizon: `${euro(p.reserve)} ÷ (${gb} × ${euro(RATES.cold)}) = ${number(Math.floor(p.horizon * 10) / 10)}`,
    family: v.family ? `${euro(v.family)}${x} ÷ ${euro(RATES.self)} ÷ ${number(RATES.gbPerHour)} ${words.gb} = ${number(p.familyHours)}` : '',
    people: v.others ? `${euro(v.others)}${once() ? '' : ' × 12'} ÷ ${euro(RATES.free)} = ${number(p.people)}` : '',
  }
  for (const [k, text] of Object.entries(formula)) {
    const row = calc.querySelector(`[data-formula=${k}]`)
    row.hidden = !text
    row.querySelector('dd').textContent = text
  }
  for (const k of ['family', 'people']) calc.querySelector(`[data-result=${k}]`).parentElement.hidden = !formula[k]
}

calc.addEventListener('input', (e) => {
  const k = e.target.name
  if (k === 'how') setUp()
  else chosen[k][kind(k)] = STEPS[k][kind(k)][e.target.value]
  show()
})
// A browser may bring back an old choice after a reload; the numbers must agree with it.
setUp()
show()
calc.hidden = false
