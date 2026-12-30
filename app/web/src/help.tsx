import { useEffect, useRef, useState } from 'react'
import type { Topic } from './helpText.ts'
import type { Text } from './text.ts'

/** The page explains itself in place: nobody is led to another window, and nothing opens until it is asked for. */
export function Help({ t, topic }: { t: Text; topic: Topic }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => setOpen(false), [topic])
  return (
    <div className="help">
      <button ref={button} type="button" className="help-button" aria-expanded={open} onClick={() => setOpen(!open)}><span aria-hidden="true">?</span>{t.help.title}</button>
      {open && (
        <div className="help-words">
          <dl>{t.help.of[topic].map(([about, words]) => <div key={about}><dt>{about}</dt><dd>{words}</dd></div>)}</dl>
          <button type="button" className="quiet" onClick={() => { setOpen(false); button.current?.focus() }}>{t.help.close}</button>
        </div>
      )}
    </div>
  )
}

/** Which explanation belongs to a page. The page of a story chooses for itself: it knows whose story it is. */
const PAGES: Record<string, Topic | null> = {
  tell: 'tell', answer: 'tell', reply: 'tell', talk: 'talk', memories: 'memories', stories: 'stories', memory: null, circles: 'circles', circle: 'circle', people: 'people', person: 'person',
  ask: 'ask', question: 'ask', about: 'about', life: 'life', collections: 'collections', collection: 'collections', legacy: 'legacy', settings: 'settings', chat: null, admin: null, farewell: null,
}
export const helpFor = (page: string) => (page in PAGES ? PAGES[page]! : 'home')
