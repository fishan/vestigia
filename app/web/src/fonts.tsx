import { useEffect, useState } from 'react'
import type { Text } from './text.ts'

export type FontId = 'nunito' | 'onest' | 'ptsans' | 'source' | 'literata' | 'lora' | 'rubik'
export type ThemeId = 'light' | 'paper' | 'calm' | 'dark' | 'contrast' | 'contrast-dark'
export type SizeId = 'normal' | 'large' | 'xlarge'

declare global {
  interface Window {
    setTheme?(theme: ThemeId): void
    setTextSize?(size: SizeId): void
  }
}

const KEY = 'vestigia-font'
const DEFAULT_FONT: FontId = 'nunito'

export const THEMES: { id: ThemeId; swatches: [bg: string, card: string, ink: string, accent: string] }[] = [
  { id: 'light', swatches: ['#ffffff', '#fff6d6', '#2f2871', '#ffce3a'] },
  { id: 'paper', swatches: ['#f7f2e7', '#efe4cf', '#2d2219', '#e5b84b'] },
  { id: 'calm', swatches: ['#f8f9fc', '#e8eef8', '#26344d', '#b8cae8'] },
  { id: 'dark', swatches: ['#353535', '#4c4e53', '#e4e5ea', '#2f6f52'] },
  { id: 'contrast', swatches: ['#ffffff', '#fff9c4', '#000000', '#ffde34'] },
  { id: 'contrast-dark', swatches: ['#000000', '#121212', '#ffffff', '#ffde34'] },
]

export const SIZES: SizeId[] = ['normal', 'large', 'xlarge']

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

const currentTheme = (): ThemeId => {
  const v = document.documentElement.dataset.theme as ThemeId | undefined
  return v && THEMES.some((t) => t.id === v) ? v : 'light'
}
const currentSize = (): SizeId => {
  const v = document.documentElement.dataset.size as SizeId | undefined
  return v && SIZES.includes(v) ? v : 'normal'
}

/** Appearance block in Settings: 5 high-legibility themes, 3 text sizes, and live font picker. */
export function FontPicker({ t }: { t: Text }) {
  const [font, setFont] = useState<FontId>(savedFont)
  const [theme, setTheme] = useState<ThemeId>(currentTheme)
  const [size, setSize] = useState<SizeId>(currentSize)
  const [fontsOpen, setFontsOpen] = useState(false)

  useEffect(() => {
    for (const f of FONTS) void loadFont(f.id)
    const root = document.documentElement
    const watch = new MutationObserver(() => {
      setTheme(currentTheme())
      setSize(currentSize())
    })
    watch.observe(root, { attributeFilter: ['data-theme', 'data-size'] })
    return () => watch.disconnect()
  }, [])

  const pickTheme = (id: ThemeId) => {
    setTheme(id)
    if (window.setTheme) window.setTheme(id)
    else document.documentElement.dataset.theme = id
  }
  const pickSize = (id: SizeId) => {
    setSize(id)
    if (window.setTextSize) window.setTextSize(id)
    else document.documentElement.dataset.size = id
  }
  const pickFont = (id: FontId) => {
    setFont(id)
    applyFont(id)
  }

  return (
    <section className="page-block pastel pastel-cream">
      <h2>{t.appearance.title}</h2>
      <p>{t.appearance.lead}</p>

      <div className="appearance-group">
        <h3>{t.appearance.themeTitle}</h3>
        <div className="theme-options" role="group" aria-label={t.appearance.themeTitle}>
          {THEMES.map((th) => {
            const [name, desc] = t.appearance.themes[th.id]
            return (
              <button key={th.id} type="button" className="font-option" aria-pressed={theme === th.id} onClick={() => pickTheme(th.id)}>
                <span className="theme-head">
                  <span className="font-name">{name}</span>
                  <span className="theme-swatches" aria-hidden="true">
                    {th.swatches.map((c, i) => <i key={i} style={{ background: c }} />)}
                  </span>
                </span>
                <span className="font-desc">{desc}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="appearance-group">
        <h3>{t.appearance.sizeTitle}</h3>
        <div className="size-options" role="group" aria-label={t.appearance.sizeTitle}>
          {SIZES.map((s) => (
            <button key={s} type="button" className="size-option" data-preview={s} aria-pressed={size === s} onClick={() => pickSize(s)}>
              {t.appearance.sizes[s]}
            </button>
          ))}
        </div>
      </div>

      <div className="appearance-group">
        <h3>{t.fonts.title}</h3>
        {(() => {
          const active = FONTS.find((f) => f.id === font) ?? FONTS[0]!
          const [activeName, activeDesc] = t.fonts.items[active.id]
          return (
            <div className="font-current">
              <div className="font-current-info" style={{ fontFamily: active.body }}>
                <span className="font-name" style={{ fontFamily: active.head }}>{activeName}</span>
                <span className="font-desc">{activeDesc}</span>
                <span className="font-sample" style={{ fontFamily: active.body }}>{t.fonts.sample}</span>
              </div>
              <button type="button" className="quiet" aria-expanded={fontsOpen} onClick={() => setFontsOpen((v) => !v)}>
                {fontsOpen ? t.fonts.hide : t.fonts.choose}
              </button>
            </div>
          )
        })()}
        {fontsOpen && (
          <div className="font-options" role="group" aria-label={t.fonts.title} style={{ marginTop: '0.75rem' }}>
            {FONTS.map((f) => {
              const [name, desc] = t.fonts.items[f.id]
              return (
                <button
                  key={f.id}
                  type="button"
                  className="font-option"
                  aria-pressed={font === f.id}
                  style={{ fontFamily: f.body }}
                  onClick={() => pickFont(f.id)}
                >
                  <span className="font-name" style={{ fontFamily: f.head }}>{name}</span>
                  <span className="font-desc">{desc}</span>
                  <span className="font-sample" style={{ fontFamily: f.body }}>{t.fonts.sample}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
