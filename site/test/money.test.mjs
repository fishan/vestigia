import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { plan, RATES } from '../static/money.js'

const monthly = { hours: 300, once: false, amount: 5, years: 5 }

test('a monthly payment is divided between today and the own reserve', () => {
  const p = plan(monthly)
  assert.deepEqual([p.gb, p.paid, p.reserve, p.work, p.threshold, p.selfSustaining, p.left], [9, 300, 75, 225, 13.5, true, 0])
  assert.equal(Math.floor(p.horizon), 208)
})
test('a large archive with a small payment honestly shows how much is missing', () => {
  const p = plan({ hours: 5000, once: false, amount: 3, years: 1 })
  assert.deepEqual([p.gb, p.reserve, p.threshold, p.selfSustaining, p.left], [150, 9, 225, false, 216])
  assert.equal(p.horizon, 1.5)
})
test('a payment in advance fills the reserve first, and never leaves it with less than its part', () => {
  const pay = (hours, amount) => { const p = plan({ hours, once: true, amount }); return [p.reserve, p.work, p.selfSustaining, p.byShare] }
  assert.deepEqual(pay(1000, 100), [45, 55, true, false], 'up to the level')
  assert.deepEqual(pay(5000, 100), [100, 0, false, false], 'all of it, if that is not enough')
  assert.deepEqual(pay(300, 100), [25, 75, true, true], 'at least a quarter')
})
test('others and family get nothing unless the person decides so', () => {
  assert.deepEqual([plan(monthly).people, plan(monthly).familyHours], [0, 0])
  const more = plan({ ...monthly, family: 2, others: 1 })
  assert.deepEqual([more.people, more.familyHours, more.reserve, more.work], [6, 2666, 75, 225], 'and it takes nothing from their own archive')
  assert.equal(plan({ hours: 300, once: true, amount: 100, others: 50 }).people, 25)
})
test('interest on the reserve really covers cold storage', () => assert.ok(RATES.self * RATES.interest >= RATES.cold))

test('the words say the same as the calculation, in every language', async () => {
  for (const file of readdirSync(new URL('../content', import.meta.url))) {
    const { default: t } = await import(`../content/${file}`)
    const notes = t.money.calc.notes.join(' ')
    for (const part of ['{cold}', '{self}', '{free}', '64', '30', RATES.share * 100, /3[.,]5/]) assert.ok(part instanceof RegExp ? part.test(notes) : notes.includes(part), `${file}: ${part}`)
    const claims = t.money.glass[2].join(' ').replace(/[\s.,]/g, '')
    for (const n of ['360', '36000', '2030', '48', '160000']) assert.ok(claims.includes(n), `${file}: ${n}`)
    assert.ok(t.steps.stages[0][2].some((x) => x.includes(`${t.path}money/`)) && t.faq.items.some(([, a]) => a.includes(`${t.path}money/`)), file)
  }
  assert.equal(4800 / RATES.gbPerHour, 160_000)
})
