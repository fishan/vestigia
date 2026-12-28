// Builds the static site into dist/. Manifesto and constitution come from ../docs/<lang>/.
// To add a language: add content/<lang>.mjs, docs/<lang>/, and list it in `languages`.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'
import en from './content/en.mjs'
import ru from './content/ru.mjs'

const languages = [en, ru]
const SITE = 'https://vestigia.men'
const REPO = 'https://github.com/fishan/vestigia'
const EMAIL = 'vestigia.men@gmail.com'
const DOCS = { manifesto: 'MANIFESTO.md', constitution: 'CONSTITUTION.md' }

const root = dirname(fileURLToPath(import.meta.url))
const dist = join(root, 'dist')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function write(path, text) {
  const file = join(dist, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}

// The trace: a voice waveform, faint in the past and solid towards the present.
function waveform() {
  const n = 150
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  let d = ''
  for (let i = 0; i < n; i++) {
    const phrase = Math.min(1, Math.max(0, Math.sin(i / 5.3 + 0.9) * 0.5 + Math.sin(i / 13.7 + 2.4) * 0.35 + 0.3))
    const h = 3 + phrase * (22 + rnd() * 50)
    const x = i * 8 + 4
    d += `<line x1="${x}" x2="${x}" y1="${(80 - h).toFixed(1)}" y2="${(80 + h * 0.85).toFixed(1)}" opacity="${(0.1 + 0.9 * (i / n) ** 1.3).toFixed(2)}"/>`
  }
  return `<svg class="trace" viewBox="0 0 1200 160" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">${d}</svg>`
}

function layout(t, { page, title, description, body, main = '' }) {
  const url = (l) => l.path + (page ? page + '/' : '')
  const alternates = languages
    .map((l) => `<link rel="alternate" hreflang="${l.code}" href="${SITE}${url(l)}">`)
    .join('\n')
  const switcher = languages
    .map((l) =>
      l === t
        ? `<li><span aria-current="true" lang="${l.code}">${l.name}</span></li>`
        : `<li><a href="${url(l)}" lang="${l.code}" hreflang="${l.code}">${l.name}</a></li>`)
    .join('')
  const nav = Object.keys(DOCS)
    .map((k) => `<li><a href="${t.path}${k}/"${page === k ? ' aria-current="page"' : ''}>${t.nav[k]}</a></li>`)
    .join('')
  return `<!DOCTYPE html>
<html lang="${t.code}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${url(t)}">
${alternates}
<link rel="alternate" hreflang="x-default" href="${SITE}${url(languages[0])}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Vestigia">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${url(t)}">
<meta property="og:image" content="${SITE}/og-${t.code}.png">
<meta property="og:locale" content="${t.code}">
<meta name="twitter:card" content="summary_large_image">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/literata-${t.code === 'ru' ? 'cyrillic' : 'latin'}.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<a class="skip" href="#main">${t.skip}</a>
<header class="top">
<a class="mark" href="${t.path}" lang="la">Vestigia</a>
<nav><ul>${nav}<li><a href="${t.path}#contact">${t.nav.contact}</a></li></ul></nav>
<ul class="langs" aria-label="${t.languageLabel}">${switcher}</ul>
</header>
<main id="main"${main}>
${body}
</main>
<footer>
<p>${t.footer.license}</p>
<p>${t.footer.privacy} <a href="${REPO}">${t.footer.source}</a></p>
</footer>
</body>
</html>
`
}

// email_off stops Cloudflare from rewriting the address into a script-dependent form.
const mail = (t, label) =>
  `<!--email_off--><a href="mailto:${EMAIL}?subject=${encodeURIComponent(t.contact.subject)}">${label}</a><!--/email_off-->`

function home(t) {
  const pairs = (items) => items.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('\n')
  return `<section class="hero">
<h1>${t.hero.heading}</h1>
<p class="lead">${t.hero.lead}</p>
<p class="actions"><a class="button" href="#contact">${t.hero.primary}</a> <a href="${t.path}manifesto/">${t.hero.secondary}</a></p>
<p class="status">${t.hero.status}</p>
</section>
${waveform()}
<section class="prose"><h2>${t.why.heading}</h2>
${t.why.paragraphs.map((p) => `<p>${p}</p>`).join('\n')}
</section>
<section><h2>${t.goals.heading}</h2>
<dl class="pairs">${pairs(t.goals.items)}</dl>
</section>
<section class="prose now"><h2>${t.honest.heading}</h2>
<ul>${t.honest.items.map((i) => `<li>${i}</li>`).join('\n')}</ul>
<p><a href="${REPO}/blob/main/docs/${t.code}/ROADMAP.md">${t.honest.link}</a></p>
</section>
<section><h2>${t.join.heading}</h2>
<dl class="pairs">${pairs(t.join.items)}</dl>
</section>
<section class="contact" id="contact"><h2>${t.contact.heading}</h2>
<p>${t.contact.text}</p>
<dl><div><dt>${t.contact.email}</dt><dd>${mail(t, EMAIL)}</dd></div>
<div><dt>${t.contact.github}</dt><dd><a href="${REPO}/issues/new">${t.contact.githubText}</a></dd></div></dl>
<p class="note">${t.contact.note}</p>
</section>`
}

function doc(t, key) {
  const file = `docs/${t.code}/${DOCS[key]}`
  const source = readFileSync(join(root, '..', file), 'utf8')
  const html = marked.parse(source).replace(/href="([A-Z_]+\.md)"/g, (_, name) => {
    const local = Object.keys(DOCS).find((k) => DOCS[k] === name)
    return `href="${local ? `${t.path}${local}/` : `${REPO}/blob/main/docs/${t.code}/${name}`}"`
  }).replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, '</table></div>')
  return {
    title: source.match(/^# (.+)$/m)[1],
    body: `<article class="prose document">
${html}
</article>
<aside class="prose after">
<p>${mail(t, t.doc.feedback)}</p>
<p><a href="${REPO}/blob/main/${file}">${t.doc.source}</a></p>
<p><a href="${t.path}">${t.doc.back}</a></p>
</aside>`,
  }
}

rmSync(dist, { recursive: true, force: true })
cpSync(join(root, 'static'), dist, { recursive: true })
const fonts = join(root, 'node_modules/@fontsource-variable/literata/files')
for (const set of ['latin', 'cyrillic']) {
  cpSync(join(fonts, `literata-${set}-wght-normal.woff2`), join(dist, 'fonts', `literata-${set}.woff2`))
}
cpSync(join(fonts, '..', 'LICENSE'), join(dist, 'fonts', 'LICENSE.txt'))

const urls = []
for (const t of languages) {
  const base = t.path.slice(1)
  write(`${base}index.html`, layout(t, { page: '', title: t.title, description: t.description, body: home(t) }))
  urls.push(t.path)
  for (const key of Object.keys(DOCS)) {
    const d = doc(t, key)
    const title = d.title.includes('Vestigia') ? d.title : `${d.title} · Vestigia`
    write(`${base}${key}/index.html`, layout(t, { page: key, title, description: t.description, body: d.body }))
    urls.push(`${t.path}${key}/`)
  }
}

write('404.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found · Vestigia</title><meta name="robots" content="noindex">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/style.css"></head>
<body><header class="top"><a class="mark" href="/" lang="la">Vestigia</a></header>
<main class="missing"><h1>There is no page here</h1><p><a href="/">Go to the home page</a></p>
<p lang="ru">Такой страницы нет. <a href="/ru/">На главную</a></p></main></body></html>
`)
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`)
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`)
write('_headers', `/*
  Content-Security-Policy: default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/fonts/*
  Cache-Control: public, max-age=31536000, immutable
`)
console.log(`Built ${urls.length} pages in ${languages.length} languages`)
