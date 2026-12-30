import { useEffect, useState } from 'react'
import type { Text } from './text.ts'

export type FontId = 'nunito' | 'onest' | 'ptsans' | 'source' | 'literata' | 'lora' | 'rubik'

const KEY = 'vestigia-font'
const DEFAULT_FONT: FontId = 'nunito'

export const FONTS: { id: FontId; head: string; body: string }[] = [
  { id: 'nunito', head: "'Nunito Variable', system-ui, sans-serif", body: "'Nunito Variable', system-ui, sans-serif" },
  { id: 'onest', head: "'Onest Variable', system-ui, sans-serif", body: "'Onest Variable', system-ui, sans-serif" },
  { id: 'ptsans', head: "'PT Sans', system-ui, sans-serif", body: "'PT Sans', system-ui, sans-serif" },
  { id: 'source', head: "'Source Sans 3 Variable', system-ui, sans-serif", body: "'Source Sans 3 Variable', system-ui, sans-serif" },
  { id: 'literata', head: "'Literata Variable', Georgia, serif", body: "'Onest Variable', system-ui, sans-serif" },
  { id: 'lora', head: "'Lora Variable', Georgia, serif", body: "'Nunito Variable', system-ui, sans-serif" },
  { id: 'rubik', head: "'Rubik Variable', system-ui, sans-serif", body: "'Rubik Variable', system-ui, sans-serif" },
]

const loaded = new Set<FontId>()

/** Loads only the local self-hosted font CSS needed for the chosen option. */
export async function loadFont(id: FontId) {
  if (loaded.has(id)) return
  loaded.add(id)
  if (id === 'nunito') await import('@fontsource-variable/nunito/index.css')
  else if (id === 'onest') await import('@fontsource-variable/onest/index.css')
  else if (id === 'ptsans') await Promise.all([import('@fontsource/pt-sans/400.css'), import('@fontsource/pt-sans/700.css')])
  else if (id === 'source') await import('@fontsource-variable/source-sans-3/index.css')
  else if (id === 'literata') await Promise.all([import('@fontsource-variable/literata/index.css'), import('@fontsource-variable/onest/index.css')])
  else if (id === 'lora') await Promise.all([import('@fontsource-variable/lora/index.css'), import('@fontsource-variable/nunito/index.css')])
  else if (id === 'rubik') await import('@fontsource-variable/rubik/index.css')
}

export function savedFont(): FontId {
  try {
    const raw = localStorage.getItem(KEY) as FontId | null
    if (raw && FONTS.some((f) => f.id === raw)) return raw
  } catch { /* Private browsing may forbid storage. */ }
  return DEFAULT_FONT
}

export function applyFont(id: FontId, remember = true) {
  const font = FONTS.find((f) => f.id === id) ?? FONTS[0]!
  document.documentElement.style.setProperty('--font-head', font.head)
  document.documentElement.style.setProperty('--font-body', font.body)
  if (remember) {
    try { localStorage.setItem(KEY, font.id) } catch { /* Ignore storage quota/mode issues. */ }
  }
  void loadFont(font.id)
}

/** Called once on startup so the chosen font applies immediately. */
export function initFont() {
  applyFont(savedFont(), false)
}

/** Live font picker inside Settings: previews each option in its own real font and switches immediately. */
export function FontPicker({ t }: { t: Text }) {
  const [current, setCurrent] = useState<FontId>(savedFont)
  // Preload all font faces only when the user actually visits Settings, so every card previews itself accurately.
  useEffect(() => {
    for (const f of FONTS) void loadFont(f.id)
  }, [])
  const choose = (id: FontId) => {
    setCurrent(id)
    applyFont(id)
  }
  return (
    <section className="page-block pastel pastel-cream">
      <h2>{t.fonts.title}</h2>
      <p>{t.fonts.lead}</p>
      <div className="font-options" role="group" aria-label={t.fonts.title}>
        {FONTS.map((f) => {
          const [name, desc] = t.fonts.items[f.id]
          return (
            <button
              key={f.id}
              type="button"
              className="font-option"
              aria-pressed={current === f.id}
              style={{ fontFamily: f.body }}
              onClick={() => choose(f.id)}
            >
              <span className="font-name" style={{ fontFamily: f.head }}>{name}</span>
              <span className="font-desc">{desc}</span>
              <span className="font-sample" style={{ fontFamily: f.body }}>{t.fonts.sample}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
