import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Text } from './text.ts'

declare global { interface Window { turnTheme(): void } }

const Drawing = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>

/** Light or dark. The choice belongs to this device; public/theme.js keeps it and shows it before the page is drawn. */
export function ThemeSwitch({ t }: { t: Text }) {
  const isDark = () => document.documentElement.dataset.theme === 'dark' || document.documentElement.dataset.theme === 'contrast-dark'
  const [dark, setDark] = useState(isDark)
  useEffect(() => {
    const root = document.documentElement
    const watch = new MutationObserver(() => setDark(isDark()))
    watch.observe(root, { attributeFilter: ['data-theme'] })
    return () => watch.disconnect()
  }, [])
  const label = dark ? t.menu.light : t.menu.dark
  return (
    <button type="button" className="theme" title={label} onClick={() => window.turnTheme()}>
      <Drawing>{dark ? <><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5" /></> : <path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7z" />}</Drawing>
      <span>{label}</span>
    </button>
  )
}

/** In a row where there is room, behind one button on a phone. `place` closes it when the page changes. */
export function Menu({ t, place, children }: { t: Text; place: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const whole = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => setOpen(false), [place])
  useEffect(() => {
    if (!open) return
    const away = (e: Event) => { if (!whole.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key) }
  }, [open])
  return (
    <div className="menu" ref={whole}>
      <button ref={button} type="button" className="menu-button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        <Drawing><path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} /></Drawing>{t.menu.title}
      </button>
      {/* A link to the page that is already open changes nothing, but the menu has done its work. */}
      <nav id="menu" className={open ? 'open' : undefined} onClick={(e) => { if ((e.target as Element).closest('a')) setOpen(false) }}>{children}</nav>
    </div>
  )
}
