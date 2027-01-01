import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HOUR, timeLeft } from '../web/src/room.ts'
import { texts } from '../web/src/text.ts'

test('the space that is left is told in hours of stories, never more than there is', () => {
  const ru = (hours: number) => timeLeft(texts.ru, hours * HOUR)
  assert.deepEqual([37.9, 21, 3.5, 2, 1.99, 0.35, 0.02, -1].map(ru), ['37 часов', '21 час', '3 часа', '2 часа', '119 минут', '21 минуту', '1 минуту', '0 минут'])
  assert.equal(timeLeft(texts.en, 1024 ** 3), '37 hours')
  assert.equal(timeLeft(texts.en, HOUR / 60), '1 minute')
})
