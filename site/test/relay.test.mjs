import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { relay } from '../worker.js'

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const jwk = publicKey.export({ format: 'jwk' })
const state = (home, key = privateKey) => {
  const value = `random.${Buffer.from(home).toString('base64url')}`
  return `${value}.${sign('sha256', Buffer.from(value), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
}
const back = (s, init) => relay(new Request(`https://vestigia.men/auth/google?code=a%2Fb&state=${s}`, init), jwk)
const HOME = 'https://192.168.1.20:5174'

test('leads a sign-in back to the home address it began at', async () => {
  const s = state(HOME)
  const reply = await back(s)
  assert.deepEqual([reply.status, reply.headers.get('Location')], [302, `${HOME}/api/v1/auth/google/callback?code=a%2Fb&state=${s}`])
  assert.equal(reply.headers.get('Referrer-Policy'), 'no-referrer')
})
test('leads nowhere else', async () => {
  const [random, , signature] = state(HOME).split('.')
  const other = Buffer.from('https://192.168.1.66:5174').toString('base64url')
  const stranger = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey
  for (const s of ['', 'x', 'a.b.c', `${random}.${other}.${signature}`, `${state(HOME)}.x`, state(HOME, stranger), state('https://evil.example:5174'), state('http://192.168.1.20:5174'), state('https://192.168.1.20.evil.example:5174')]) {
    const reply = await back(s)
    assert.deepEqual([reply.status, reply.headers.get('Location')], [400, null], s)
  }
  assert.equal((await back(state(HOME), { method: 'POST' })).status, 400)
  assert.equal((await relay(new Request(`https://vestigia.men/auth/google?state=${state(HOME)}`))).status, 400)
})
