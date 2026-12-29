// Runs before the page is drawn, so that a dark page never flashes white. Until a person chooses, their device decides.
(() => {
  const KEY = 'vestigia-theme'
  const root = document.documentElement
  const dark = matchMedia('(prefers-color-scheme: dark)')
  const chosen = () => { try { return localStorage.getItem(KEY) } catch { return null } }
  const show = () => { root.dataset.theme = chosen() ?? (dark.matches ? 'dark' : 'light') }
  show()
  dark.addEventListener('change', show)
  // The same choice in the other windows of this browser.
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) show() })
  window.turnTheme = () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
    try { localStorage.setItem(KEY, next) } catch { /* It will last until the page is closed. */ }
    root.dataset.theme = next
  }
})()
