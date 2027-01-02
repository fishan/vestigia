import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { contact } from '../worker.js'

const env = { RESEND_API_KEY: 'test-key' }
const good = { name: 'Anna', email: 'anna@example.com', message: 'I would like to help.', language: 'en' }
let sent, answer
beforeEach(() => {
  sent = []
  answer = () => Response.json({ id: '1' })
  globalThis.fetch = async (url, options) => { sent.push({ url, options }); return answer() }
})
const post = (body, { origin = 'https://vestigia.men', e = env } = {}) =>
  contact(new Request('https://vestigia.men/api/contact', {
    method: 'POST', headers: { Origin: origin }, body: typeof body === 'string' ? body : JSON.stringify(body),
  }), e)

test('sends a message with the visitor as the reply address', async () => {
  assert.equal((await post(good)).status, 200)
  const mail = JSON.parse(sent[0].options.body)
  assert.equal(sent[0].url, 'https://api.resend.com/emails')
  assert.equal(sent[0].options.headers.Authorization, 'Bearer test-key')
  assert.deepEqual([mail.to, mail.reply_to], [['vestigia.men@gmail.com'], 'anna@example.com'])
  assert.match(mail.text, /I would like to help\./)
})
const application = { ...good, topic: 'application', country: 'Finland', languages: 'Suomi, English', roles: ['translator', 'lawyer'], time: 'hours', link: 'https://example.com', language: 'fi' }
test('turns an application into a row of a table with the same columns in every language', async () => {
  assert.equal((await post({ ...application, message: 'Hei! "Sauna"\n<b>ja</b> järvi', name: '=1+1', country: '@SUM(A1)', link: '-1+1' })).status, 200)
  const mail = JSON.parse(sent[0].options.body)
  assert.match(mail.subject, /application: =1\+1 \(lawyer, translator\)/)
  const csv = Buffer.from(mail.attachments[0].content, 'base64').toString('utf8')
  const [head, row] = csv.split('\r\n')
  assert.equal(head, '\uFEFF"date","name","email","country","languages","roles","time","link","message","site_language"')
  // Formulas do not run, quotes do not break the row, and letters stay whole.
  assert.match(row, /^"\d{4}-\d\d-\d\d","'=1\+1","anna@example.com","'@SUM\(A1\)","Suomi, English","lawyer, translator","hours","'-1\+1","Hei! ""Sauna""\n<b>ja<\/b> järvi","fi"$/)
  assert.match(mail.html, /&lt;b&gt;ja&lt;\/b&gt; järvi/)
  assert.doesNotMatch(mail.html, /<b>/)
})
test('asks for what an application needs', async () => {
  for (const wrong of [{ name: ' ' }, { roles: [] }, { roles: ['king'] }, { roles: 'lawyer' }, { time: 'always' }, { topic: 'other' }]) {
    assert.equal((await post({ ...application, ...wrong })).status, 422, JSON.stringify(wrong))
  }
  assert.equal(sent.length, 0)
})
test('names the topic in the subject', async () => {
  for (const topic of ['suggestion', 'support']) await post({ ...good, topic })
  await post(good)
  assert.deepEqual(sent.map((s) => JSON.parse(s.options.body).subject), ['Vestigia suggestion: Anna', 'Vestigia support: Anna', 'Vestigia support: Anna'])
})
test('reports whether the form is ready without revealing the key', async () => {
  const ask = async (e) => (await contact(new Request('https://vestigia.men/api/contact'), e)).json()
  assert.deepEqual([await ask(env), await ask({})], [{ ready: true }, { ready: false }])
})
test('refuses other sites, a missing key, and other methods', async () => {
  assert.equal((await post(good, { origin: 'https://evil.example' })).status, 403)
  assert.equal((await post(good, { e: {} })).status, 503)
  assert.equal((await contact(new Request('https://vestigia.men/api/contact', { method: 'DELETE' }), env)).status, 405)
  assert.equal(sent.length, 0)
})
test('refuses invalid input', async () => {
  for (const [body, status] of [['{', 400], ['null', 400], [{ ...good, email: 'x' }, 422], [{ ...good, email: 'a@b.c, d@e.f' }, 422],
    [{ ...good, message: '  ' }, 422], [{ ...good, message: 'x'.repeat(5001) }, 422], ['x'.repeat(40_000), 413]]) {
    assert.equal((await post(body)).status, status)
  }
  assert.equal(sent.length, 0)
})
test('keeps line breaks out of the subject', async () => {
  await post({ ...good, name: 'A\r\nBcc: someone@example.com' })
  assert.doesNotMatch(JSON.parse(sent[0].options.body).subject, /[\r\n]/)
})
test('silently drops automated messages', async () => {
  assert.equal((await post({ ...good, website: 'spam' })).status, 200)
  assert.equal(sent.length, 0)
})
test('limits the number of messages', async () => {
  const e = { ...env, CONTACT_LIMIT: { limit: async () => ({ success: false }) } }
  assert.equal((await post(good, { e })).status, 429)
})
test('admits failure when Resend refuses or is unreachable', async () => {
  answer = () => new Response('', { status: 403 })
  assert.equal((await post(good)).status, 502)
  answer = () => { throw new Error('network') }
  assert.equal((await post(good)).status, 502)
})
