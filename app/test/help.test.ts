// The explanations on the pages name buttons. If a button is renamed, its explanation must be renamed too.
import assert from 'node:assert/strict'
import { test } from 'node:test'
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
