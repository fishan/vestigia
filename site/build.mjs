// Builds the static site into dist/. The manifesto, the constitution, and the agreements come from ../docs/<lang>/.
// To add a language: add content/<lang>.mjs and list it in `languages`. With docs/<lang>/, list it in `documents` too.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'
import en from './content/en.mjs'
import ru from './content/ru.mjs'
import de from './content/de.mjs'
import fr from './content/fr.mjs'
import es from './content/es.mjs'
import it from './content/it.mjs'
import pt from './content/pt.mjs'
import nl from './content/nl.mjs'
import pl from './content/pl.mjs'
import ro from './content/ro.mjs'
import uk from './content/uk.mjs'
import sv from './content/sv.mjs'
import da from './content/da.mjs'
import nb from './content/nb.mjs'
import fi from './content/fi.mjs'
import { ROLES, TIMES, TOPICS } from './questionnaire.mjs'
import { RATES } from './static/money.js'

const languages = [en, de, fr, es, it, pt, nl, pl, uk, ro, sv, da, nb, fi, ru]
/** The manifesto, the constitution, and the agreements exist in the languages of `docs`. Other visitors get the English text. */
const documents = [en, ru]
const documentsOf = (t) => (documents.includes(t) ? t : en)
const SITE = 'https://vestigia.men'
const REPO = 'https://github.com/fishan/vestigia'
const EMAIL = 'vestigia.men@gmail.com'
/** Where people tell and listen to stories. */
const APP = 'https://app.vestigia.men/'
const SPONSORS = [['Buy Me a Coffee', 'https://buymeacoffee.com/fishan'], ['Patreon', 'https://www.patreon.com/AleksFishan'], ['PayPal', 'https://www.paypal.com/paypalme/aleksfishan']]
/** Where the claims about glass can be checked, in the order of the texts. */
const GLASS = [
  ['SPhotonix, 5D Memory Crystal', 'https://www.tomshardware.com/pc-components/storage/sphotonix-pushes-5d-glass-storage-toward-data-center-pilots'],
  ['Cerabyte', 'https://www.blocksandfiles.com/data-management/2025/07/02/cerabyte-promises-fast-dense-low-cost-tape-alternative-by-2030/1595617'],
  ['Microsoft Project Silica', 'https://doi.org/10.1038/s41586-025-10042-w'],
]
const DOCS = { manifesto: 'MANIFESTO.md', constitution: 'CONSTITUTION.md', terms: 'TERMS.md', agreement: 'DATA_AGREEMENT.md', privacy: 'PRIVACY.md' }
/** The first two stand in the menu, the rest at the bottom of every page. */
const IN_MENU = ['manifesto', 'constitution']
const AT_BOTTOM = { terms: 'terms', agreement: 'agreement', privacy: 'rules' }

const root = dirname(fileURLToPath(import.meta.url))
const dist = join(root, 'dist')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function write(path, text) {
  const file = join(dist, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}

// The trace: several voices speaking in turn, each in its own colour.
function waveform() {
  const n = 120
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  let d = ''
  for (let i = 0; i < n; i++) {
    const turn = i % 20
    const phrase = Math.sin(((turn + 0.5) / 20) * Math.PI)
    const h = 6 + phrase * (18 + rnd() * 46)
    const x = i * 10 + 5
    d += `<line class="v${Math.floor(i / 20) % 4} d${i % 10}" x1="${x}" x2="${x}" y1="${(75 - h).toFixed(1)}" y2="${(75 + h).toFixed(1)}"/>`
  }
  return `<svg class="trace" viewBox="0 0 1200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${d}</svg>`
}

function miniWave(k) {
  const hs = [5, 9, 14, 8, 16, 11, 6, 13, 9, 4]
  return `<svg class="mini" viewBox="0 0 80 36" aria-hidden="true">${hs
    .map((h, i) => `<line class="d${(i * 3 + k) % 10}" x1="${i * 8 + 4}" x2="${i * 8 + 4}" y1="${18 - h}" y2="${18 + h}"/>`)
    .join('')}</svg>`
}

function layout(t, { page, title, description, body, main = '' }) {
  // The page about money exists in every language, the documents only in some.
  const same = page === 'money' || !page ? languages : documents
  const url = (l) => l.path + (page && same.includes(l) ? page + '/' : '')
  const alternates = same
    .map((l) => `<link rel="alternate" hreflang="${l.code}" href="${SITE}${url(l)}">`)
    .join('\n')
  // By name. Those in Cyrillic letters stand where they would be if written in Latin ones.
  const place = (l) => ({ ru: 'Russian', uk: 'Ukrainian' })[l.code] ?? l.name
  const switcher = [...languages].sort((a, b) => place(a).localeCompare(place(b), 'en'))
    .map((l) =>
      l === t
        ? `<li><span aria-current="true" lang="${l.code}">${l.name}</span></li>`
        : `<li><a href="${url(l)}" lang="${l.code}" hreflang="${l.code}">${l.name}</a></li>`)
    .join('')
  const texts = documentsOf(t)
  const nav = `<li><a href="${t.path}#plan">${t.nav.plan}</a></li>` + IN_MENU
    .map((k) => `<li><a href="${texts.path}${k}/"${texts === t ? '' : ` hreflang="${texts.code}"`}${page === k ? ' aria-current="page"' : ''}>${t.nav[k]}</a></li>`)
    .join('') + `<li><a href="${t.path}money/"${page === 'money' ? ' aria-current="page"' : ''}>${t.money.title}</a></li>`
  return `<!DOCTYPE html>
<html lang="${t.code}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${url(t)}">
${alternates}
<link rel="alternate" hreflang="x-default" href="${SITE}${url(en)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Vestigia">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${url(t)}">
<meta property="og:image" content="${SITE}/og-${documentsOf(t).code}.png">
<meta property="og:locale" content="${t.code}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffce3a">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/rubik-${['ru', 'uk'].includes(t.code) ? 'cyrillic' : 'latin'}.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
<script src="/theme.js"></script>
<script src="/site.js" defer></script>${page === 'money' ? '\n<script src="/money-page.js" type="module"></script>' : ''}
</head>
<body class="${page === 'money' ? 'page-money' : page ? 'page-doc' : 'page-home'}">
<a class="skip" href="#main">${t.skip}</a>
<header class="top">
<a class="mark" href="${t.path}" lang="la"><img src="/logo.svg" alt="Vestigia" width="108" height="25"></a>
<details class="langs"><summary><span class="hidden">${t.languageLabel}: </span><span class="long">${t.name}</span><span class="short" aria-hidden="true">${t.code.toUpperCase()}</span></summary><ul>${switcher}</ul></details>
<button type="button" class="menu-button" aria-expanded="false" aria-controls="menu"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path class="closed" d="M4 7h16M4 12h16M4 17h16"/><path class="opened" d="M6 6l12 12M18 6L6 18"/></svg><span>${t.menu.title}</span></button>
<nav id="menu"><ul>${nav}<li><a href="${t.path}#contact" data-topic="application">${t.nav.contact}</a></li><li class="switch"><button type="button" class="theme to-dark" title="${t.menu.dark}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7z"/></svg><span>${t.menu.dark}</span></button><button type="button" class="theme to-light" title="${t.menu.light}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5"/></svg><span>${t.menu.light}</span></button></li></ul></nav>
</header>
<main id="main"${main}>
${body}
</main>
<footer>
<p>${Object.entries(AT_BOTTOM).map(([k, name]) => `<a href="${texts.path}${k}/"${texts === t ? '' : ` hreflang="${texts.code}"`}>${t.footer[name]}</a>`).join(' · ')}</p>
<p>© 2026 Vestigia · ${mail(t, EMAIL)}</p>
<p>${t.footer.license}</p>
<p>${t.footer.privacy} <a href="${t.path}money/">${t.money.title}</a> · <a href="${t.path}money/#support">${t.money.support[0]}</a> · <a href="${REPO}">${t.footer.source}</a></p>
</footer>
</body>
</html>
`
}

// email_off stops Cloudflare from rewriting the address into a script-dependent form.
const mail = (t, label) =>
  `<!--email_off--><a href="mailto:${EMAIL}?subject=${encodeURIComponent(t.contact.subject)}">${label}</a><!--/email_off-->`

function home(t) {
  const { form } = t.contact
  const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`
  return `<section class="hero">
<h1>${t.hero.heading}</h1>
<div class="hero-text">
<p class="lead">${t.hero.lead}</p>
<p class="actions"><a class="button" href="#contact" data-topic="application">${t.hero.primary}</a> <a class="plain" href="#plan">${t.hero.secondary}</a></p>
</div>
<div class="voices">
${t.hero.voices.map(([who, says], i) => `<figure class="voice b${i}"><blockquote>${says}</blockquote><figcaption>${miniWave(i)}${who}</figcaption></figure>`).join('\n')}
</div>
${waveform()}
<p class="fine">${t.hero.note} <button type="button" class="motion" data-stop="${t.motion.stop}" data-start="${t.motion.start}">${t.motion.stop}</button></p>
</section>

<section class="ask">
<div><h2>${t.ask.heading}</h2><p>${t.ask.text}</p></div>
<div class="ask-card"><ul class="deck" aria-live="polite" data-tone="0">${t.ask.questions.map((q) => `<li>${q}</li>`).join('')}</ul>
<button type="button" class="button next">${t.ask.button}</button></div>
</section>

<section class="demo">
<div class="intro"><h2>${t.demo.heading}</h2><p>${t.demo.text}</p></div>
<div class="demo-row reveal">
<ol class="chat">${t.demo.chat.map(([who, says]) => `<li class="${who}"><b>${t.demo[who]}</b><span>${says}</span></li>`).join('')}</ol>
<div class="result"><h3>${t.demo.card}</h3>
<dl>${t.demo.fields.map(([k, v, src]) => `<div><dt>${k}</dt><dd>${v} <small>${src}</small></dd></div>`).join('')}</dl>
<p>${t.demo.original}</p></div>
</div>
</section>

<section class="trial" id="trial">
<div><h2>${t.trial.heading}</h2><p>${t.trial.text}</p>
<p class="actions"><a class="button" href="${APP}">${t.trial.open}</a> <a class="plain" href="#contact" data-topic="application" data-role="tester">${t.trial.ask}</a></p>
<p class="small">${t.trial.note}</p></div>
<ol>${t.trial.steps.map(([h, p]) => `<li><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol>
</section>

<section class="life">
<div class="intro"><h2>${t.life.heading}</h2><p>${t.life.text}</p></div>
<ol class="ages reveal">${t.life.ages.map(([age, says]) => `<li><b>${age}</b><span>${says}</span></li>`).join('')}</ol>
</section>

<section class="plan" id="plan">
<div class="intro"><h2>${t.plan.heading}</h2><p>${t.plan.text}</p></div>
<div class="groups">${t.plan.groups.map(([h, items]) => `<div class="group"><h3>${h}</h3>${list(items)}</div>`).join('\n')}</div>
</section>

<section class="path">
<h2>${t.steps.heading}</h2>
<ol>${t.steps.stages.map(([when, what, items]) => `<li><p class="when">${when}</p><h3>${what}</h3>${list(items)}</li>`).join('\n')}</ol>
<p><a href="${REPO}/blob/main/docs/${documentsOf(t).code}/ROADMAP.md">${t.steps.link}</a></p>
</section>

<section class="faq">
<h2>${t.faq.heading}</h2>
<div>${t.faq.items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('\n')}</div>
</section>

<section class="join">
<h2>${t.join.heading}</h2>
<dl>${t.join.items.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('\n')}</dl>
</section>

<section class="contact" id="contact">
<h2>${t.contact.heading}</h2>
<p>${t.contact.text}</p>
<p class="address">${mail(t, EMAIL)}</p>
<form class="letter" hidden ${['sending', 'sent', 'failed', 'invalid', 'noroles'].map((k) => `data-${k}="${esc(t.contact.form[k])}"`).join(' ')}>
<fieldset class="wide pills"><legend>${form.topic}</legend>${TOPICS.map((k, i) => `<label><input type="radio" name="topic" value="${k}"${i ? '' : ' checked'}><span>${form.topics[k]}</span></label>`).join('')}</fieldset>
<label>${form.name}<input name="name" autocomplete="name" maxlength="100"></label>
<label>${form.email}<input name="email" type="email" autocomplete="email" maxlength="200" required></label>
<fieldset class="wide application" hidden disabled>
<label>${form.country}<input name="country" autocomplete="country-name" maxlength="100"></label>
<label>${form.languages}<input name="languages" maxlength="200"></label>
<fieldset class="wide pills"><legend>${form.role}</legend>${ROLES.map((k) => `<label><input type="checkbox" name="roles" value="${k}"><span>${form.roles[k]}</span></label>`).join('')}</fieldset>
<label>${form.time}<select name="time" required><option value="">${form.choose}</option>${TIMES.map((k) => `<option value="${k}">${form.times[k]}</option>`).join('')}</select></label>
<label>${form.link}<input name="link" type="url" maxlength="300" placeholder="https://"></label>
</fieldset>
<label class="wide"><span class="message-label" ${TOPICS.map((k) => `data-${k}="${esc(form.messages[k])}"`).join(' ')}>${form.messages[TOPICS[0]]}</span><textarea name="message" rows="6" minlength="5" maxlength="5000" required></textarea></label>
<label class="trap" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<p class="wide form-end"><button class="button">${t.contact.form.send}</button> <span class="form-status" role="status"></span></p>
<p class="wide note">${t.contact.form.privacy} <span class="application" hidden>${form.keep}</span></p>
</form>
<p><a href="${REPO}/issues/new">${t.contact.githubText}</a></p>
<p class="note">${t.contact.note}</p>
</section>`
}

function money(t) {
  const { note, support, idea, wallets, pay, free, glass, never, report, more, calc } = t.money
  const euro = (x) => new Intl.NumberFormat(t.code, { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(x) ? 0 : 2 }).format(x)
  const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`
  // The parts of a payment have the same names and colours in the text and in the calculator.
  const PARTS = ['work', 'reserve', 'family', 'others']
  const names = Object.fromEntries(PARTS.map((k, i) => [k, pay[1][i][0]]))
  const slider = (name, label, hint = '') => `<label class="slider ${name}"><span>${label} <output data-of="${name}"></output></span><input type="range" name="${name}" min="0" step="1">${hint && `<small>${hint}</small>`}</label>`
  const words = Object.fromEntries(['hour', 'gb', 'month', 'one', 'own', 'left'].map((k) => [k, calc[k]]))
  return `<section class="money-top">
<h1>${t.money.title}</h1>
<p class="lead">${note}</p>
<div class="support" id="support"><h2>${support[0]}</h2><p>${support[1]}</p>
<p class="actions">${SPONSORS.map(([name, url]) => `<a class="sponsor" href="${url}" target="_blank" rel="noopener">${name}</a>`).join('')}</p></div>
</section>

<section>
<div class="intro"><h2>${idea[0]}</h2><p>${idea[1]}</p><p>${idea[2]}</p></div>
<h2 class="lesser">${wallets[0]}</h2>
<div class="wallets">${wallets[1].map(([h, p]) => `<div><h3>${h}</h3><p>${p.replace(/(\d)(?: (?=\d{3}\b)| × | (?=[cс][mм]))/g, (x, d) => d + x.slice(1).replace(/ /g, '&nbsp;'))}</p></div>`).join('')}</div>
</section>

<section class="paying">
<h2>${pay[0]}</h2>
<ul class="parts">${pay[1].map(([h, p], i) => `<li class="${PARTS[i]}"><h3>${h}</h3><p>${p}</p></li>`).join('')}</ul>
<p class="aside">${free}</p>
</section>

<section class="counting">
<div class="intro"><h2>${calc.heading}</h2><p>${calc.lead}</p></div>
<div class="calc" hidden data-words="${esc(JSON.stringify(words))}">
<div class="choose">
${slider('hours', calc.size)}
<fieldset class="pills"><legend>${calc.how}</legend><label><input type="radio" name="how" value="month" checked><span>${calc.monthly}</span></label><label><input type="radio" name="how" value="once"><span>${calc.once}</span></label></fieldset>
${slider('amount', calc.amount)}
${slider('years', calc.years)}
${slider('family', names.family)}
${slider('others', names.others, calc.zero)}
</div>
<div class="outcome">
<h3>${calc.split}</h3>
<div class="split" aria-hidden="true">${PARTS.map((k) => `<i class="${k}"></i>`).join('')}</div>
<dl class="amounts">${PARTS.map((k) => `<div class="${k}"><dt>${names[k]}</dt><dd data-part="${k}"></dd></div>`).join('')}<div class="total"><dt>${calc.total}</dt><dd data-part="total"></dd></div></dl>
<dl class="figures"><div><dt>${calc.saved}</dt><dd data-result="saved"></dd></div><div><dt>${calc.horizon}</dt><dd data-result="horizon"></dd></div><div><dt>${calc.future}</dt><dd data-result="family"></dd></div><div><dt>${calc.people}</dt><dd data-result="people"></dd></div></dl>
<progress class="level" max="1" aria-label="${esc(calc.threshold)}"></progress>
<p class="own" role="status"></p>
<h3>${calc.formula}</h3>
<dl class="formula">${[['volume', calc.volume], ['threshold', calc.threshold], ['saved', calc.saved], ['horizon', calc.horizon], ['family', calc.future], ['people', calc.people]].map(([k, name]) => `<div data-formula="${k}"><dt>${name}</dt><dd></dd></div>`).join('')}</dl>
</div>
</div>
<ul class="notes">${calc.notes.map((n) => `<li>${n.replace(/\{(\w+)\}/g, (_, k) => euro(RATES[k]))}</li>`).join('')}</ul>
</section>

<section>
<div class="intro"><h2>${glass[0]}</h2><p>${glass[1]}</p></div>
<div class="facts">${glass[2].map((p, i) => `<div><h3><a href="${GLASS[i][1]}">${GLASS[i][0]}</a></h3><p>${p.replace(/(\d)(?: (?=\d{3}\b)| × | (?=[cс][mм]))/g, (x, d) => d + x.slice(1).replace(/ /g, '&nbsp;'))}</p></div>`).join('')}</div>
<p class="aside">${glass[3]}</p>
</section>

<section class="promises">
<div><h2>${never[0]}</h2>${list(never[1])}</div>
<div><h2>${report[0]}</h2><p>${report[1]}</p>${list(report[2])}</div>
<p class="wide"><a href="${REPO}/blob/main/docs/${documentsOf(t).code}/FUNDING.md">${more}</a><br>${mail(t, t.doc.feedback)}</p>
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
for (const font of ['rubik', 'shantell-sans']) {
  const from = join(root, 'node_modules/@fontsource-variable', font)
  for (const set of ['latin', 'latin-ext', 'cyrillic']) {
    cpSync(join(from, 'files', `${font}-${set}-wght-normal.woff2`), join(dist, 'fonts', `${font}-${set}.woff2`))
  }
  cpSync(join(from, 'LICENSE'), join(dist, 'fonts', `LICENSE-${font}.txt`))
}

/** The names of all texts, so that a translation cannot lack one. */
const shape = (v, at = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => shape(x, `${at}.${k}`)) : [at])

const urls = []
for (const t of languages) {
  const missing = shape(en).filter((k) => !shape(t).includes(k))
  if (missing.length) throw new Error(`content/${t.code}.mjs has no ${missing.join(', ')}`)
  const base = t.path.slice(1)
  write(`${base}index.html`, layout(t, { page: '', title: t.title, description: t.description, body: home(t) }))
  urls.push(t.path)
  write(`${base}money/index.html`, layout(t, { page: 'money', title: `${t.money.title} · Vestigia`, description: t.money.description, body: money(t) }))
  urls.push(`${t.path}money/`)
  if (documents.includes(t)) for (const key of Object.keys(DOCS)) {
    const d = doc(t, key)
    const title = d.title.includes('Vestigia') ? d.title : `${d.title} · Vestigia`
    write(`${base}${key}/index.html`, layout(t, { page: key, title, description: t.description, body: d.body }))
    urls.push(`${t.path}${key}/`)
  }
}

write('404.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found · Vestigia</title><meta name="robots" content="noindex">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/style.css"><script src="/theme.js"></script></head>
<body class="page-doc"><header class="top"><a class="mark" href="/" lang="la"><img src="/logo.svg" alt="Vestigia" width="108" height="25"></a></header>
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
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/fonts/*
  Cache-Control: public, max-age=31536000, immutable
`)
console.log(`Built ${urls.length} pages in ${languages.length} languages`)
