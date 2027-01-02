/**
 * The way the person has come through the pages of this tab. The browser only knows how many steps there were, and not where they led:
 * one step back may leave Vestigia or open the same page once more.
 */
const KEPT = 'vestigia-way'
let way: string[] = []
let at = 0
let replacing = false
const here = () => location.hash || '#/'
const keep = () => { try { sessionStorage.setItem(KEPT, JSON.stringify(way)) } catch { /* The way is known until the page is loaded anew. */ } }
const note = () => { way[at] = here(); history.replaceState({ ...history.state, way: at }, ''); keep() }

/** Called once, after the address has been cleaned from what came with it. */
export function startWay() {
  const known = history.state?.way
  try { way = JSON.parse(sessionStorage.getItem(KEPT) ?? '[]') } catch { way = [] }
  // Somebody who has just come from elsewhere must not be led back there.
  if (typeof known === 'number' && Array.isArray(way) && known < way.length) at = known
  else { way = []; at = 0 }
  note()
  addEventListener('hashchange', () => {
    const known = history.state?.way
    if (typeof known === 'number') at = known
    else if (!replacing) { at++; way = way.slice(0, at) }
    replacing = false
    note()
  })
}

/** Where a page belongs, for those who have opened it directly. */
const ABOVE: Record<string, string> = { memory: '#/stories', answer: '#/stories', collection: '#/collections', person: '#/people', ask: '#/people', question: '#/questions', circle: '#/circles', feedback: '#/tester', ideas: '#/tester' }

/** One step back: to the page that was on the screen before this one. */
export function goBack() {
  for (let i = at - 1; i >= 0; i--) if (way[i] !== here()) { history.go(i - at); return }
  replacePage(ABOVE[here().split('/')[1] ?? ''] ?? '#/')
}
/** The page gives its place to another one, and nobody comes back to it. */
export function replacePage(hash: string) {
  if (hash === here()) return
  replacing = true
  location.replace(hash)
}
/** Something is finished: a recording, a question, a conversation. "Back" must not lead into it again. */
export function finishAt(hash: string) {
  if (at > 0 && way[at - 1] === hash) history.back()
  else replacePage(hash)
}
