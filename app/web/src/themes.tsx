import { useCallback, useEffect, useState } from 'react'
import { api, type Memory } from './api.ts'
import { Problem, useAction } from './parts.tsx'
import { applyDictated, DictateButton, settleDictated } from './notes.tsx'
import { SaidBy } from './said.tsx'
import type { Text } from './text.ts'

export type Look = { text: string; show: 'all' | 'waiting' | 'open' | 'closed' | 'together' | 'loose' | 'unthemed'; sort: 'new' | 'old' | 'long'; theme: string }
export const EVERYTHING: Look = { text: '', show: 'all', sort: 'new', theme: '' }
/** Whoever opens a story and comes back finds the list as they left it. Kept only while the page is open. */
export const looked = { last: EVERYTHING }

export const sameTheme = (a: string, b: string) => a.toLowerCase().replaceAll('ё', 'е') === b.toLowerCase().replaceAll('ё', 'е')

/** The themes of one story; each leads to all stories about the same. */
export function ThemeLinks({ t, themes, beside }: { t: Text; themes: string[]; beside: string }) {
  return themes.length === 0 ? null : (
    <p className="part-chips theme-links"><b>{t.themes.title}:</b>{themes.map((x) => <span key={x} className="with-voice"><a className="part-chip" href="#/stories" onClick={() => { looked.last = { ...EVERYTHING, theme: x } }}>{x}</a><SaidBy t={t} beside={beside} field="theme" text={x} /></span>)}</p>
  )
}

const MOST = 12
type Choices = { themes: string[]; choices: string[]; suggested: string[] }

/** Themes are chosen with one touch: nobody has to invent or type them. */
export function Themes({ t, memory, texts = 0, onChange }: { t: Text; memory: string; /** How many recordings are written down: with every new one more can be suggested. */ texts?: number; onChange: (m: Memory) => void }) {
  const [known, setKnown] = useState<Choices | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  const [own, setOwn] = useState('')
  const { busy, error, run } = useAction(t)
  // The buttons keep their places while the person is choosing.
  const load = useCallback(async () => { const r = await api<Choices>('GET', `/memories/${memory}/themes`); setKnown(r); setChosen(r.themes) }, [memory])
  useEffect(() => { load().catch(() => {}) }, [load, texts])
  if (!known) return null

  const has = (list: string[], x: string) => list.some((y) => sameTheme(x, y))
  const keepVoice = (name: string) => settleDictated((home) => `${home}|${name}`, (home) => home === `memory:${memory}:theme`)
  const save = (next: string[], spoken?: string) => run(async () => {
    const { version } = (await api<{ memory: Memory }>('GET', `/memories/${memory}`)).memory
    const updated = (await api<{ memory: Memory }>('PATCH', `/memories/${memory}`, { version, themes: next })).memory
    setChosen(updated.themes ?? [])
    if (spoken) keepVoice(spoken)
    onChange(updated)
  })
  const flip = (x: string) => save(has(chosen, x) ? chosen.filter((y) => !sameTheme(x, y)) : [...chosen, x])
  const full = chosen.length >= MOST
  const rest = [...known.themes, ...chosen, ...known.choices].filter((x, i, all) => !has(known.suggested, x) && !has(all.slice(0, i), x))
  const chips = (list: string[]) => (
    <div className="part-chips">
      {list.map((x) => <button key={x} type="button" className={`part-chip${has(chosen, x) ? ' active' : ''}`} aria-pressed={has(chosen, x)} disabled={busy || (full && !has(chosen, x))} onClick={() => flip(x)}>{x}</button>)}
    </div>
  )
  const add = () => {
    const x = own.replace(/\s+/g, ' ').trim()
    if (!x || full) return
    setOwn('')
    const already = chosen.find((y) => sameTheme(x, y))
    if (already) return keepVoice(already)
    const name = known.choices.find((y) => sameTheme(x, y)) ?? x
    save([...chosen, name], name)
  }
  return (
    <div className="section-sub themes">
      <h3>{t.themes.title}</h3>
      <p className="hint after">{t.themes.lead}</p>
      {known.suggested.length > 0 && <><h4>{t.themes.suggested}</h4>{chips(known.suggested)}<h4>{t.themes.others}</h4></>}
      {chips(rest)}
      {full ? <p className="hint">{t.themes.full}</p> : (
        <>
          <div className="row theme-own">
            <label>{t.themes.own}<input name="theme" maxLength={40} value={own} placeholder={t.themes.example} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} /></label>
            <button type="button" className="quiet" disabled={busy || !own.trim()} onClick={add}>{t.themes.add}</button>
          </div>
          <DictateButton t={t} place="theme" home={`memory:${memory}:theme`} compact hasText={Boolean(own.trim())} onText={(w, m) => setOwn((prev) => applyDictated(prev, w, m).slice(0, 40))} />
        </>
      )}
      <Problem>{error}</Problem>
    </div>
  )
}
