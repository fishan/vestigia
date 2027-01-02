import { useEffect, useRef, useState } from 'react'
import type { Topic } from './helpText.ts'
import { goBack } from './way.ts'
import type { Text } from './text.ts'

/** Leads to the page that was on the screen before. */
export const BackButton = ({ t }: { t: Text }) => <button type="button" className="back-button" onClick={goBack}><span aria-hidden="true">«</span>{t.papers.back}</button>

/** The page explains itself in place: nobody is led to another window, and nothing opens until it is asked for. */
export function Help({ t, topic, showBack = false }: { t: Text; topic: Topic; showBack?: boolean }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => setOpen(false), [topic])
  return (
    <div className="help">
      <div className="help-bar">
        {showBack && <BackButton t={t} />}
        <button ref={button} type="button" className="help-button" aria-expanded={open} onClick={() => setOpen(!open)}><span aria-hidden="true">?</span>{t.help.title}</button>
      </div>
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
  tell: 'tell', answer: 'answer', reply: 'reply', talk: 'talk', memories: 'memories', stories: 'stories', memory: null, circles: 'circles', circle: 'circle', people: 'people', person: 'person',
  ask: 'ask', question: 'question', questions: 'questions', about: 'about', life: 'life', collections: 'collections', collection: 'collections', legacy: 'legacy', settings: 'settings', feedback: 'feedback', ideas: 'ideas', /* The page is an explanation itself. */ tester: null, chat: 'chat', farewell: 'farewell', admin: 'admin',
}
export function helpFor(page: string, extra = ''): Topic | null {
  if (page === 'circle' && extra) return extra.startsWith('ask') ? 'ask' : extra === 'tell' ? 'answer' : 'reply'
  return page in PAGES ? PAGES[page]! : 'home'
}
