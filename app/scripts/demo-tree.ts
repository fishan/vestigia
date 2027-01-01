/**
 * Launches a completely isolated temporary Vestigia instance on http://127.0.0.1:4173
 * seeded with a 5-generation family tree (14 relatives across all 7 floors, 6 connected close accounts
 * with encrypted portrait photos, and 5 stories mentioning relatives).
 *
 * Does NOT touch your real database or files.
 * Run: node scripts/demo-tree.ts
 */
import { createHash, randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { createApp } from '../server/app.ts'
import { readConfig } from '../server/config.ts'
import { newId } from '../server/crypto.ts'
import { openDb, type Fact } from '../server/db.ts'
import type { Mail } from '../server/mail.ts'
import { createProviders } from '../server/providers.ts'
import { localStorage } from '../server/storage.ts'
import { counted } from '../server/tally.ts'
import { newKey, openKey, seal } from '../server/vault.ts'
import { startMongo } from './mongo.ts'

const PORT = Number(process.env.DEMO_PORT || 4173)
const ORIGIN = `http://127.0.0.1:${PORT}`

/** Generates a crisp valid RGB PNG portrait (180x180) with soft background, shoulders, head, hair, and smile. */
function makePortraitPng(bg: [number, number, number], shirt: [number, number, number], hair: [number, number, number], skin: [number, number, number] = [243, 210, 184]): Buffer {
  const w = 180
  const h = 180
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1)
    raw[row] = 0
    for (let x = 0; x < w; x++) {
      let [r, g, b] = bg
      // Subtle warm vignette
      const vx = (x - w / 2) / w
      const vy = (y - h / 2) / h
      const shade = Math.max(0.84, 1 - (vx * vx + vy * vy) * 0.45)
      r = Math.round(r * shade)
      g = Math.round(g * shade)
      b = Math.round(b * shade)

      // Shoulders / shirt ellipse
      const sx = (x - 90) / 68
      const sy = (y - 178) / 56
      if (sx * sx + sy * sy <= 1) [r, g, b] = shirt

      // Neck
      if (x >= 77 && x <= 103 && y >= 106 && y <= 134) [r, g, b] = [skin[0] - 12, skin[1] - 14, skin[2] - 12]

      // Hair back halo
      const hbx = (x - 90) / 42
      const hby = (y - 76) / 46
      if (hbx * hbx + hby * hby <= 1) [r, g, b] = hair

      // Face oval
      const fx = (x - 90) / 34
      const fy = (y - 82) / 40
      if (fx * fx + fy * fy <= 1) [r, g, b] = skin

      // Hair top fringe
      const htx = (x - 90) / 36
      const hty = (y - 54) / 22
      if (htx * htx + hty * hty <= 1 && y < 74) [r, g, b] = hair

      // Eyes
      if ((x - 78) ** 2 + (y - 80) ** 2 <= 12 || (x - 102) ** 2 + (y - 80) ** 2 <= 12) [r, g, b] = [45, 38, 56]

      // Gentle smile arc
      const mx = x - 90
      const my = y - 97
      if (mx >= -11 && mx <= 11 && Math.abs(my - (mx * mx) / 28) < 1.8) [r, g, b] = [142, 74, 68]

      const off = row + 1 + x * 3
      raw[off] = Math.max(0, Math.min(255, r))
      raw[off + 1] = Math.max(0, Math.min(255, g))
      raw[off + 2] = Math.max(0, Math.min(255, b))
    }
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length, 0)
    const name = Buffer.from(type, 'ascii')
    const crcBuf = Buffer.alloc(4)
    crcBuf.writeUInt32BE(crc32(Buffer.concat([name, data])) >>> 0, 0)
    return Buffer.concat([len, name, data, crcBuf])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const mongoFolder = mkdtempSync(join(tmpdir(), 'vestigia-demo-mongo-'))
const filesFolder = join(tmpdir(), `vestigia-demo-files-${randomUUID()}`)
const mongo = await startMongo(mongoFolder, 27100 + Math.floor(Math.random() * 800))

const config = readConfig({
  NODE_ENV: 'development',
  PORT: String(PORT),
  HOST: '127.0.0.1',
  APP_ORIGIN: ORIGIN,
  REGISTRATION: 'open',
  MONGO_URL: mongo.url,
  MONGO_DB: 'vestigia_demo',
  AI_DIR: 'nowhere',
  MIN_FREE_GB: '0',
})
const db = await openDb(config)
const letters: Mail[] = []
const services = counted({
  db,
  config,
  mailer: async (m) => { letters.push(m) },
  providers: createProviders(config),
  push: { key: 'demo-key', knock: async () => 'sent' as const },
  storage: localStorage(filesFolder),
  now: () => new Date(),
})

let elenaSessionCookie = ''
let elenaUserId = ''
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const app = createApp(services)
// Convenience 1-click sign-in route ONLY in this local isolated demo server.
app.get('/demo-enter', async (_req, res) => {
  if (elenaUserId) await db.sessions.updateMany({ user_id: elenaUserId }, { $set: { confirmed_at: new Date() } })
  res.setHeader('Set-Cookie', `${elenaSessionCookie}; Path=/; HttpOnly; SameSite=Lax`)
  res.redirect(302, '/#/about')
})
// Local-only demo inbox so confirmation codes sent to *@demo.vestigia can be read when testing.
app.get('/demo-mail', (_req, res) => {
  const recent = [...letters].reverse().slice(0, 15)
  const items = recent.map((m) => {
    const code = m.text.match(/\b(\d{6})\b/)?.[1]
    return `<div style="border:1px solid #d4cfc3;border-radius:12px;padding:14px 16px;margin:12px 0;background:#fff">
      <div><strong>Кому:</strong> ${esc(m.to)} &nbsp;|&nbsp; <strong>Тема:</strong> ${esc(m.subject)}</div>
      ${code ? `<div style="font-size:28px;font-weight:700;letter-spacing:4px;margin:10px 0;color:#145c43">${code}</div>` : ''}
      <pre style="white-space:pre-wrap;font-family:inherit;margin:6px 0 0;color:#444">${esc(m.text)}</pre>
    </div>`
  }).join('')
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.send(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Demo почта Vestigia</title></head>
    <body style="font-family:system-ui,sans-serif;max-width:680px;margin:24px auto;padding:0 16px;background:#faf7f0;color:#1f1c18">
      <h1 style="margin:0 0 8px">Почта демо-стенда</h1>
      <p style="margin:0 0 16px;color:#555">Сюда попадают письма с кодами подтверждения для <code>*@demo.vestigia</code>. Обновите страницу после отправки кода.</p>
      ${items || '<p>Писем пока нет.</p>'}
    </body></html>`)
})

const server = app.listen(PORT, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
const base = `${ORIGIN}/api/v1`

async function apiCall(method: string, path: string, body?: object, cookie = '') {
  const r = await fetch(`${base}${path}`, {
    method,
    headers: {
      Origin: ORIGIN,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
  const setCookie = r.headers.getSetCookie?.() ?? []
  const data = await r.json().catch(() => null)
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status}: ${JSON.stringify(data)}`)
  return { data, setCookie }
}

async function createMember(email: string, displayName: string, fullName: string) {
  const before = letters.length
  const codeRes = await apiCall('POST', '/auth/code', { email, language: 'ru' })
  const browserCookie = codeRes.setCookie.map((c) => c.split(';')[0]).join('; ')
  const code = letters[before]!.text.match(/\b(\d{6})\b/)![1]!
  const verify = await apiCall('POST', '/auth/verify', { email, code, language: 'ru' }, browserCookie)
  const session = verify.setCookie.find((c) => c.startsWith('session=') || c.startsWith('__Host-session='))!.split(';')[0]!
  const patched = await apiCall('PATCH', '/me', { version: verify.data.user.version, display_name: displayName, name: fullName, language: 'ru' }, session)
  return { id: patched.data.user.id as string, cookie: session, name: displayName }
}

async function uploadPhoto(cookie: string, png: Buffer, caption: string, year: string, main = false) {
  const q = new URLSearchParams({ caption, year, main: main ? 'true' : 'false' })
  const r = await fetch(`${base}/me/about/photos?${q.toString()}`, {
    method: 'POST',
    body: new Uint8Array(png),
    headers: {
      Origin: ORIGIN,
      Cookie: cookie,
      'Content-Type': 'image/png',
      'X-Part-SHA256': createHash('sha256').update(png).digest('hex'),
    },
  })
  if (!r.ok) throw new Error(`Photo upload failed: ${r.status} ${await r.text()}`)
  return r.json()
}

// 1. Create Elena (main demo user) and 6 real close relatives in Vestigia.
const elena = await createMember('elena@demo.vestigia', 'Елена', 'Елена Викторовна Смирнова')
elenaSessionCookie = elena.cookie
elenaUserId = elena.id

const tamara = await createMember('tamara@demo.vestigia', 'Мама Тамара', 'Тамара Матвеевна Смирнова')
const sergey = await createMember('sergey@demo.vestigia', 'Сергей', 'Сергей Александрович Смирнов')
const olga = await createMember('olga@demo.vestigia', 'Ольга', 'Ольга Викторовна Морозова')
const maria = await createMember('maria@demo.vestigia', 'Мария', 'Мария Сергеевна Смирнова')
const dmitry = await createMember('dmitry@demo.vestigia', 'Дмитрий', 'Дмитрий Сергеевич Смирнов')
const artem = await createMember('artem@demo.vestigia', 'Артём', 'Артём Дмитриевич Смирнов')
const irina = await createMember('irina@demo.vestigia', 'Ирина', 'Ирина Викторовна Соколова')

// 2. Connect all 7 as close people with Elena.
for (const rel of [tamara, sergey, olga, maria, dmitry, artem, irina]) {
  const inv = await apiCall('POST', '/invites', {}, elena.cookie)
  const token = String(inv.data.link).split('#invite=')[1]!
  await apiCall('POST', '/invites/accept', { token }, rel.cookie)
}

// 3. Upload portraits and About info for Elena and her 6 close relatives (with `shown: true`).
await apiCall('PUT', '/me/about', {
  shown: true,
  items: [
    { kind: 'born', text: 'Елатьма, деревянный дом у реки Оки', when: '1971' },
    { kind: 'parents', text: 'Мама Тамара и папа Виктор, прожили вместе 48 лет', when: '1945–2019' },
    { kind: 'worked', text: 'Учительница музыки в детской школе искусств', when: '1993–2026' },
    { kind: 'loves', text: 'Сад, старые фотографии и семейные ужины по воскресеньям', when: '' },
  ],
}, elena.cookie)
await uploadPhoto(elena.cookie, makePortraitPng([255, 236, 195], [56, 118, 92], [116, 72, 48]), 'В саду в Елатьме', '2024', true)
await uploadPhoto(elena.cookie, makePortraitPng([214, 232, 255], [140, 74, 110], [88, 52, 34]), 'Наша свадьба с Сергеем', '1994', false)
await uploadPhoto(elena.cookie, makePortraitPng([225, 245, 224], [64, 96, 152], [95, 58, 38]), 'Выпускной в музыкальном училище', '1990', false)

const closeProfiles = [
  { who: tamara, bg: [255, 228, 212] as [number, number, number], shirt: [122, 68, 98] as [number, number, number], hair: [210, 206, 202] as [number, number, number], caption: 'На крыльце нашего дома', year: '2022', about: 'Родилась в Елатьме, 40 лет проработала библиотекарем.' },
  { who: sergey, bg: [216, 233, 255] as [number, number, number], shirt: [48, 86, 134] as [number, number, number], hair: [72, 62, 58] as [number, number, number], caption: 'После рыбалки на Оке', year: '2023', about: 'Инженер-конструктор, люблю походы и столярное дело.' },
  { who: olga, bg: [236, 224, 255] as [number, number, number], shirt: [44, 128, 108] as [number, number, number], hair: [152, 92, 52] as [number, number, number], caption: 'Прогулка по осеннему парку', year: '2024', about: 'Младшая сестра, врач-педиатр.' },
  { who: maria, bg: [220, 245, 226] as [number, number, number], shirt: [186, 94, 62] as [number, number, number], hair: [66, 44, 34] as [number, number, number], caption: 'В поездке по Карелии', year: '2025', about: 'Архитектор, собираю семейные рецепты.' },
  { who: dmitry, bg: [255, 243, 204] as [number, number, number], shirt: [62, 102, 86] as [number, number, number], hair: [62, 48, 40] as [number, number, number], caption: 'С Артёмом на катке', year: '2025', about: 'Программист, оцифровываю старые плёнки.' },
  { who: artem, bg: [255, 224, 232] as [number, number, number], shirt: [46, 108, 174] as [number, number, number], hair: [176, 132, 74] as [number, number, number], caption: 'Первый день в детском саду', year: '2024', about: 'Люблю рисовать поезда и слушать сказки бабушки.' },
  { who: irina, bg: [240, 232, 255] as [number, number, number], shirt: [110, 74, 152] as [number, number, number], hair: [92, 64, 48] as [number, number, number], caption: 'На прогулке в Ярославле', year: '2025', about: 'Сводная сестра по отцу Виктору Петровичу, живём в Ярославле.' },
]
for (const p of closeProfiles) {
  await apiCall('PUT', '/me/about', { shown: true, items: [{ kind: 'other', text: p.about, when: '' }] }, p.who.cookie)
  await uploadPhoto(p.who.cookie, makePortraitPng(p.bg, p.shirt, p.hair), p.caption, p.year, true)
}

// 4. Populate a full branching 5-generation extended family (20 relatives + Elena = 21 cards):
//    maternal & paternal branches, grandfather's brother, cousins on both sides, nephew, in-laws, son-in-law, grandchildren!
const treeItems = [
  // Maternal great-grandparents
  { id: 'gg1', role: 'great_grandparent', label: 'Прадед по маме', name: 'Фёдор Никитич', years: '1898–1972', note: 'Был сельским кузнецом, сам построил дом на берегу Оки.', person_ids: [], partner_ids: ['gg2'] },
  { id: 'gg2', role: 'great_grandparent', label: 'Прабабушка по маме', name: 'Агриппина Семёновна', years: '1902–1986', note: 'Знала десятки старинных песен и все лесные травы.', person_ids: [], partner_ids: ['gg1'] },

  // Maternal grandparents + grandfather's brother!
  { id: 'gp1', role: 'grandparent', label: 'Дедушка по маме', name: 'Матвей Иванович', years: '1924–1999', note: 'Прошёл войну, потом строил мосты и учил нас ловить рыбу.', person_ids: [], parent_ids: ['gg1', 'gg2'], partner_ids: ['gp2'] },
  { id: 'gp2', role: 'grandparent', label: 'Бабушка по маме', name: 'Клавдия Фёдоровна', years: '1927–2008', note: 'Пекла самый вкусный ржаной хлеб до рассвета.', person_ids: [], partner_ids: ['gp1'] },
  { id: 'gu1', role: 'grand_uncle_aunt', label: 'Брат дедушки Матвея', name: 'Дед Василий', years: '1929–2004', note: 'Младший брат дедушки, работал лесником и привозил нам мёд.', person_ids: [], parent_ids: ['gg1', 'gg2'] },

  // Paternal grandparents
  { id: 'gp3', role: 'grandparent', label: 'Дедушка по папе', name: 'Пётр Васильевич', years: '1921–1994', note: 'Железнодорожник, объездил полстраны.', person_ids: [], partner_ids: ['gp4'] },
  { id: 'gp4', role: 'grandparent', label: 'Бабушка по папе', name: 'Нина Сергеевна', years: '1923–2005', note: 'Прекрасно шила и вязала всем внукам варежки.', person_ids: [], partner_ids: ['gp3'] },

  // Parents generation: Mom + Aunt (maternal), Dad + Uncle (paternal), Spouse's parents (in-laws)
  { id: 'p1', role: 'parent', label: 'Мама', name: 'Тамара Матвеевна', years: 'род. 1948', note: 'Наша главная хранительница семейных историй.', person_ids: [tamara.id], parent_ids: ['gp1', 'gp2'], partner_ids: ['p2'] },
  { id: 'a1', role: 'aunt_uncle', label: 'Тётя (сестра мамы)', name: 'Тётя Галина', years: 'род. 1953', note: 'Мамина младшая сестра, живёт в Нижнем Новгороде.', person_ids: [], parent_ids: ['gp1', 'gp2'] },
  { id: 'p2', role: 'parent', label: 'Папа', name: 'Виктор Петрович', years: '1945–2019', note: 'Играл на баяне и научил нас кататься на велосипеде.', person_ids: [], parent_ids: ['gp3', 'gp4'], partner_ids: ['p1'] },
  { id: 'p3', role: 'aunt_uncle', label: 'Дядя (брат папы)', name: 'Дядя Николай', years: '1950–2021', note: 'Ходил на теплоходах по Волге и привозил арбузы.', person_ids: [], parent_ids: ['gp3', 'gp4'] },
  { id: 'il1', role: 'in_law_parent', label: 'Свёкор', name: 'Александр Иванович', years: '1942–2015', note: 'Отец Сергея, мастер на все руки.', person_ids: [], partner_ids: ['il2'] },
  { id: 'il2', role: 'in_law_parent', label: 'Свекровь', name: 'Людмила Павловна', years: 'род. 1946', note: 'Мама Сергея, печёт знаменитый медовик.', person_ids: [], partner_ids: ['il1'] },

  // Elena's generation: Husband, Sister, Maternal Cousin, Paternal Cousin
  { id: 'm1', role: 'spouse', label: 'Муж', name: 'Сергей Смирнов', years: 'род. 1969', note: 'Познакомились на студенческом вечере в 1992 году.', person_ids: [sergey.id], parent_ids: ['il1', 'il2'], partner_ids: ['me'] },
  { id: 'm2', role: 'sibling', label: 'Младшая сестра', name: 'Ольга Морозова', years: 'род. 1974', note: 'Все летние каникулы провели вместе у бабушки.', person_ids: [olga.id], parent_ids: ['p1', 'p2'] },
  { id: 'cs1', role: 'cousin', label: 'Двоюродная сестра', name: 'Светлана', years: 'род. 1976', note: 'Дочка тёти Гали, каждое лето гостила у нас в деревне.', person_ids: [], parent_ids: ['a1'] },
  { id: 'cs2', role: 'cousin', label: 'Двоюродный брат', name: 'Андрей', years: 'род. 1975', note: 'Сын дяди Николая, научил нас плавать.', person_ids: [], parent_ids: ['p3'] },

  // Children generation: Daughter + Son-in-law, Son, Nephew
  { id: 'c1', role: 'child', label: 'Дочь', name: 'Мария Смирнова', years: 'род. 1995', note: 'Наше солнышко, всегда придумывает семейные праздники.', person_ids: [maria.id], parent_ids: ['me', 'm1'], partner_ids: ['ic1'] },
  { id: 'ic1', role: 'in_law_child', label: 'Зять', name: 'Павел', years: 'род. 1993', note: 'Муж Маши, замечательный отец для Алисы.', person_ids: [], partner_ids: ['c1'] },
  { id: 'c2', role: 'child', label: 'Сын', name: 'Дмитрий Смирнов', years: 'род. 1999', note: 'Помог всей семье подключиться к Vestigia.', person_ids: [dmitry.id], parent_ids: ['me', 'm1'] },
  { id: 'np1', role: 'nephew_niece', label: 'Племянник', name: 'Егор', years: 'род. 2002', note: 'Сын Ольги, учится на врача.', person_ids: [], parent_ids: ['m2'] },

  // Grandchildren generation
  { id: 'gc1', role: 'grandchild', label: 'Внук', name: 'Артём', years: 'род. 2021', note: 'Обожает бабушкины пироги и истории про деда Матвея.', person_ids: [artem.id], parent_ids: ['c2'] },
  { id: 'gc2', role: 'grandchild', label: 'Внучка', name: 'Алиса', years: 'род. 2024', note: 'Самая младшая в нашей семье.', person_ids: [], parent_ids: ['c1', 'ic1'] },
]
await apiCall('PUT', '/me/tree', { items: treeItems }, elena.cookie)

// 4b. Seed Mama Tamara's own tree (adds Kлавдия's parents & brother!) and share it with Elena as a layer.
await apiCall('PUT', '/me/tree', {
  items: [
    { id: 't-dad', role: 'parent', label: 'Папа', name: 'Матвей Иванович', years: '1924–1999', note: '', person_ids: [], partner_ids: ['t-mom'] },
    { id: 't-mom', role: 'parent', label: 'Мама', name: 'Клавдия Фёдоровна', years: '1927–2008', note: '', person_ids: [], parent_ids: ['t-ggf', 't-ggm'], partner_ids: ['t-dad'] },
    { id: 't-ggf', role: 'grandparent', label: 'Дед по маме', name: 'Семён Архипович', years: '1899–1968', note: 'Строил мельницы на реке, знал плотницкое дело.', person_ids: [], partner_ids: ['t-ggm'] },
    { id: 't-ggm', role: 'grandparent', label: 'Бабушка по маме', name: 'Вера Васильевна', years: '1903–1982', note: 'Ткала льняные рушники и вышивала крестиком.', person_ids: [], partner_ids: ['t-ggf'] },
    { id: 't-unc', role: 'aunt_uncle', label: 'Брат мамы', name: 'Дядя Степан', years: '1931–2001', note: 'Служил на флоте, потом жил в Севастополе.', person_ids: [], parent_ids: ['t-ggf', 't-ggm'] },
    { id: 't-elena', role: 'child', label: 'Дочь', name: 'Елена', years: 'род. 1971', note: '', person_ids: [elena.id], parent_ids: ['me'] },
  ],
}, tamara.cookie)
await apiCall('PUT', `/me/tree/sharing/${elena.id}`, {}, tamara.cookie)

// 4c. Seed Half-sister Irina's own tree (shares father Виктор Петрович and adds his 2nd wife & Irina's son!)
await apiCall('PUT', '/me/tree', {
  items: [
    { id: 'i-dad', role: 'parent', label: 'Папа', name: 'Виктор Петрович', years: '1945–2019', note: 'Наш общий отец.', person_ids: [], partner_ids: ['i-mom'] },
    { id: 'i-mom', role: 'parent', label: 'Мама', name: 'Надежда Ильинична', years: 'род. 1952', note: 'Вторая жена Виктора Петровича, учительница литературы.', person_ids: [], partner_ids: ['i-dad'] },
    { id: 'i-son', role: 'child', label: 'Сын', name: 'Максим Соколов', years: 'род. 2004', note: 'Студент, увлекается фотографией.', person_ids: [], parent_ids: ['me'] },
  ],
}, irina.cookie)
await apiCall('PUT', `/me/tree/sharing/${elena.id}`, {}, irina.cookie)

// 5. Add 5 saved stories with confirmed facts so "Рассказов: N" badges and "Найдено в рассказах" work live!
async function addDemoStory(title: string, when: string, people: { name: string; note: string }[]) {
  const id = newId(Date.now())
  const wrapped_key = newKey(config.masterKey, id)
  const key = openKey(config.masterKey, id, wrapped_key)
  const now = new Date()
  await db.memories.insertOne({
    _id: id,
    owner_id: elena.id,
    client_id: randomUUID(),
    status: 'saved',
    title,
    description: `Воспоминание: ${title}`,
    language: 'ru',
    when_sealed: seal(key, 'when', when),
    access: { level: 'private', people: [] },
    wrapped_key,
    version: 1,
    recorded_at: now,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  })
  const facts: Fact[] = people.map((p, idx) => ({
    id: `f-${idx}`,
    kind: 'person',
    value: p.name,
    note: p.note,
    source: 'author',
    confirmed_by_author: true,
    quote: null,
  }))
  await db.insights.insertOne({
    _id: id,
    owner_id: elena.id,
    sealed: seal(key, `insight:${id}`, { title, facts, question: null, asked: [], enough: true }),
    engine: null,
    confirmed_at: now,
    updated_at: now,
  })
}

await addDemoStory('Как прадед Фёдор строил дом у Оки', '1925', [{ name: 'Фёдор Никитич', note: 'прадедушка' }, { name: 'Агриппина Семёновна', note: 'прабабушка' }])
await addDemoStory('Рыбалка с дедушкой Матвеем на рассвете', '1981', [{ name: 'Матвей Иванович', note: 'дедушка' }, { name: 'Клавдия Фёдоровна', note: 'бабушка' }, { name: 'Ольга Морозова', note: 'сестра' }])
await addDemoStory('Мамин хлеб и летние каникулы', '1983', [{ name: 'Тамара Матвеевна', note: 'мама' }, { name: 'Клавдия Фёдоровна', note: 'бабушка' }, { name: 'Ольга Морозова', note: 'сестра' }])
await addDemoStory('Как мы с Сергеем познакомились на вечере', '1992', [{ name: 'Сергей Смирнов', note: 'муж' }, { name: 'Тамара Матвеевна', note: 'мама' }])
await addDemoStory('Как сосед дядя Гриша починил наш старый велосипед', '1984', [{ name: 'Дядя Гриша', note: 'сосед' }, { name: 'Виктор Петрович', note: 'папа' }])

console.log(`DEMO_READY ${ORIGIN}/demo-enter`)
console.log('Open that URL in your browser to sign in as Елена with a 15-person 5-generation family tree!')

const stop = () => {
  server.close(() => {
    db.close().finally(async () => {
      await mongo.stop()
      rmSync(filesFolder, { recursive: true, force: true })
      rmSync(mongoFolder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
      process.exit(0)
    })
  })
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
