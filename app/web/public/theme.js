// Runs before the page is drawn, so that a chosen theme or text size never flashes. Until a person chooses, their device decides.
(() => {
  const THEME_KEY = 'vestigia-theme'
  const LIGHT_KEY = 'vestigia-theme-light'
  const SIZE_KEY = 'vestigia-size'
  const THEMES = ['light', 'paper', 'calm', 'dark', 'contrast', 'contrast-dark']
  const SIZES = ['normal', 'large', 'xlarge']
  const root = document.documentElement
  const dark = matchMedia('(prefers-color-scheme: dark)')
  const read = (k) => { try { return localStorage.getItem(k) } catch { return null } }
  const write = (k, v) => { try { localStorage.setItem(k, v) } catch { /* It will last until the page is closed. */ } }
  const show = () => {
    const saved = read(THEME_KEY)
    const theme = saved && THEMES.includes(saved) ? saved : (dark.matches ? 'dark' : 'light')
    root.dataset.theme = theme
    const size = read(SIZE_KEY)
    root.dataset.size = size && SIZES.includes(size) ? size : 'normal'
  }
  show()
  dark.addEventListener('change', show)
  // The same choice in the other windows of this browser.
  addEventListener('storage', (e) => { if (e.key === THEME_KEY || e.key === SIZE_KEY || e.key === null) show() })
  const isDark = (t) => t === 'dark' || t === 'contrast-dark'
  window.setTheme = (theme) => {
    const next = THEMES.includes(theme) ? theme : 'light'
    if (!isDark(next)) write(LIGHT_KEY, next)
    write(THEME_KEY, next)
    root.dataset.theme = next
  }
  window.setTextSize = (size) => {
    const next = SIZES.includes(size) ? size : 'normal'
    write(SIZE_KEY, next)
    root.dataset.size = next
  }
  window.turnTheme = () => {
    const lastLight = read(LIGHT_KEY)
    const back = lastLight && !isDark(lastLight) && THEMES.includes(lastLight) ? lastLight : 'light'
    window.setTheme(isDark(root.dataset.theme) ? back : 'dark')
  }
})()
