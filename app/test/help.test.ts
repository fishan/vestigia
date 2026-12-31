// The explanations on the pages name buttons. If a button is renamed, its explanation must be renamed too.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readNotice } from '../server/alarm.ts'
import { texts } from '../web/src/text.ts'

test('explanations name only the words that are really on the pages', () => {
  for (const { help, ...pages } of Object.values(texts)) {
    const words = JSON.stringify(pages).replaceAll('\\"', '"')
    for (const [topic, points] of Object.entries(help.of)) {
      assert.ok(points.length > 1, topic)
      for (const [, name] of JSON.stringify(points).matchAll(/[«“]([^»”]+)[»”]/g)) assert.ok(words.includes(name!), `${topic}: “${name}”`)
    }
  }
})

test('the letters of the plan for a leak are ready to be sent', () => {
  const plan = readFileSync(new URL('../../docs/ru/INCIDENT.md', import.meta.url), 'utf8')
  const letters = [...plan.replaceAll('\r\n', '\n').matchAll(/```text\n([^]*?)```/g)].map((m) => m[1]!)
  assert.equal(letters.length, 2)
  assert.throws(() => readNotice(letters[0]!), /brackets/, 'nobody sends it without saying what has happened')
  for (const letter of letters) assert.match(readNotice(letter.replace(/\[[^\]]*\]/g, 'x')).en.text, /^Hello,[^]*vestigia\.men@gmail\.com$/)
})
