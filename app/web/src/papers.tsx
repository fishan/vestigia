import { useEffect, useState, type ReactNode } from 'react'
import type { Language, Text } from './text.ts'

/** The documents of the project, read here and not on another site. The same files stand on vestigia.men. */
const PAPERS = {
  terms: { en: () => import('../../../docs/en/TERMS.md?raw'), ru: () => import('../../../docs/ru/TERMS.md?raw') },
  agreement: { en: () => import('../../../docs/en/DATA_AGREEMENT.md?raw'), ru: () => import('../../../docs/ru/DATA_AGREEMENT.md?raw') },
}
export type PaperName = keyof typeof PAPERS
export const isPaper = (name: string): name is PaperName => name in PAPERS
const HERE: Record<string, string> = { 'TERMS.md': '#/terms', 'DATA_AGREEMENT.md': '#/agreement' }

export function usePaper(name: PaperName, language: Language) {
  const [text, setText] = useState('')
  useEffect(() => {
    let current = true
    setText('')
    PAPERS[name][language]().then((m) => { if (current) setText(m.default) }, () => {})
    return () => { current = false }
  }, [name, language])
  return text
}
export const versionOf = (text: string) => text.match(/\bv\d+\.\d+\b/)?.[0] ?? ''

/** Bold words, addresses, and names of files inside a line. */
function words(line: string, language: Language): ReactNode[] {
  return line.split(/(\*\*.+?\*\*|\[[^\]]+\]\([^)]+\)|`[^`]+`)/).map((x, i) => {
    if (x.startsWith('**')) return <b key={i}>{words(x.slice(2, -2), language)}</b>
    if (x.startsWith('`')) return x.slice(1, -1)
    const link = x.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (!link) return x
    const [, label, to] = link as unknown as [string, string, string]
    const outside = /^https?:/.test(to) ? to : `https://github.com/fishan/vestigia/blob/main/docs/${language}/${to}`
    return HERE[to] ? <a key={i} href={HERE[to]}>{label}</a> : <a key={i} href={outside} target="_blank" rel="noreferrer">{label}</a>
  })
}

/** Only what these documents use: headings, paragraphs, lists, and quotations. */
export function PaperText({ text, language, below = 0 }: { text: string; language: Language; below?: number }) {
  const blocks = text.replaceAll('\r', '').split(/\n(?=#)|\n{2,}/).map((b) => b.trim()).filter(Boolean)
  return blocks.map((block, i) => {
    const heading = block.match(/^(#+) (.+)$/)
    if (heading) {
      const Tag = `h${Math.min(heading[1]!.length + below, 4)}` as 'h1'
      return <Tag key={i}>{words(heading[2]!, language)}</Tag>
    }
    const items = block.split(/\n(?=(?:- |\d+\. ))/)
    const Tag = /^\d+\. /.test(block) ? 'ol' : 'ul'
    if (/^(- |\d+\. )/.test(block)) return <Tag key={i}>{items.map((x, n) => <li key={n}>{words(x.replace(/^(- |\d+\. )/, ''), language)}</li>)}</Tag>
    if (block.startsWith('> ')) return <p key={i} className="panel">{words(block.replace(/^> ?/gm, ''), language)}</p>
    return <p key={i}>{words(block, language)}</p>
  })
}

export function PaperPage({ t, name, language }: { t: Text; name: PaperName; language: Language }) {
  const text = usePaper(name, language)
  return (
    <article className="paper-text">
      <PaperText text={text} language={language} />
      <p className="links"><button className="link" onClick={() => (history.length > 1 ? history.back() : (location.hash = '#/'))}>{t.papers.back}</button></p>
    </article>
  )
}

export const siteOf = (language: Language) => `https://vestigia.men/${language === 'en' ? '' : `${language}/`}`

export function Foot({ t, language, tester = false, place = '' }: { t: Text; language: Language; tester?: boolean; place?: string }) {
  const from = place && !['feedback', 'ideas'].includes(place) ? `/${place}` : ''
  return (
    <>
      {tester && (
        <div className="beta-bar" role="region" aria-label={t.feedback.reportBtn}>
          <span className="beta-bar-note">{t.feedback.barNote}</span>
          <a className="quiet button small-btn" href="#/tester">{t.feedback.tester.title}</a>
          <a className="quiet button small-btn" href={`#/feedback${from}`}>{t.feedback.reportBtn}</a>
        </div>
      )}
      <footer>
        <a className="site" href={siteOf(language)} target="_blank" rel="noreferrer">{t.papers.site}</a>
        <a href="#/terms">{t.papers.terms}</a>
        <a href="#/agreement">{t.papers.agreement}</a>
        <a href={`${siteOf(language)}privacy/`} target="_blank" rel="noreferrer">{t.papers.privacy}</a>
      </footer>
    </>
  )
}
