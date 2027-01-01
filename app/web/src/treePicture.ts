import { CARD_H, CARD_W, type TreeLayout } from './treeLayout.ts'

/**
 * The family tree as one large picture (SVG): it stays sharp at any size, opens in any browser, and needs neither Vestigia nor the internet.
 * Drawn the same way for the button on the page and for the archive a person takes away.
 */
export type TreePicture = {
  layout: TreeLayout
  title: string
  footer: string
  nameOf: (id: string) => string
  roleOf: (id: string) => string
  yearsOf: (id: string) => string
  /** The whole photograph as a `data:` address; a picture must not ask for anything from elsewhere. */
  photoOf?: (id: string) => string | null | undefined
  layerLabelOf?: (id: string) => string | null
  /** Only for the person's own archive: a picture that is sent to others says nothing of the notes. */
  noteOf?: (id: string) => string
}

const HEADER = 84
const FOOTER = 48
const PAD = 28
const FONT = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif'
const esc = (v: string) => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')

/** Nobody can measure letters without a screen, so their width is taken with a little to spare. */
const widthOf = (text: string, size: number) => [...text].reduce((sum, c) => sum + (/[\s.,:;'’|ilIjtfr()-]/.test(c) ? 0.36 : /[mwMWжшщюыфЖШЩЮЫФМ@]/.test(c) ? 0.95 : c === c.toLowerCase() ? 0.6 : 0.74), 0) * size
function cut(text: string, size: number, width: number) {
  if (widthOf(text, size) <= width) return text
  let out = [...text]
  while (out.length > 1 && widthOf(`${out.join('')}…`, size) > width) out = out.slice(0, -1)
  return `${out.join('').trimEnd()}…`
}
function wrap(text: string, size: number, width: number, most: number) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  for (const [i, w] of words.entries()) {
    const last = lines.at(-1)
    if (last !== undefined && widthOf(`${last} ${w}`, size) <= width) lines[lines.length - 1] = `${last} ${w}`
    else if (lines.length < most) lines.push(w)
    else { lines[most - 1] = `${last} ${words.slice(i).join(' ')}`; break }
  }
  return lines.map((x) => cut(x, size, width))
}
const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? `${[...parts[0]!][0]}${[...parts[1]!][0]}` : [...(parts[0] ?? '?')].slice(0, 2).join('')).toUpperCase()
}

export function treeSvg({ layout, title, footer, nameOf, roleOf, yearsOf, photoOf, layerLabelOf, noteOf }: TreePicture) {
  const width = Math.round(layout.width + PAD * 2)
  const height = Math.round(layout.height + HEADER + FOOTER)
  const text = (x: number, y: number, size: number, weight: number, color: string, value: string, more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}"${more}>${esc(value)}</text>`
  const cards = layout.nodes.map(({ id, x, y, isMe, gen }, i) => {
    const layer = layerLabelOf?.(id) ?? null
    const ground = isMe ? '#ffce3a' : layer ? '#f5f0ff' : gen < 0 ? '#fff9ec' : gen === 0 ? '#eefaf2' : '#eef5ff'
    const stripe = isMe ? '#2f2871' : layer ? '#7c62b5' : gen < 0 ? '#d48938' : gen === 0 ? '#2c8f63' : '#4a7fc7'
    const photo = photoOf?.(id)
    const ax = x + 14, ay = y + 26, side = 68
    const tx = ax + side + 12, room = CARD_W - (tx - x) - 12
    const role = cut(roleOf(id), 11.5, room - 14)
    const lines = wrap(nameOf(id), 15, room, noteOf ? 2 : 3)
    const years = yearsOf(id)
    return [
      `<rect x="${x}" y="${y}" width="${CARD_W}" height="${CARD_H}" rx="14" fill="${ground}"/>`,
      `<path d="M${x} ${y + 14}a14 14 0 0 1 14-14h${CARD_W - 28}a14 14 0 0 1 14 14z" fill="${stripe}" clip-path="inset(0 0 9px 0)"/>`,
      `<rect x="${x}" y="${y}" width="${CARD_W}" height="${CARD_H}" rx="14" fill="none" stroke="${isMe || layer ? stripe : '#c9c6dc'}" stroke-width="${isMe ? 2.2 : 1.6}"${layer ? ' stroke-dasharray="6 4"' : ''}/>`,
      photo
        ? `<clipPath id="p${i}"><rect x="${ax}" y="${ay}" width="${side}" height="${side}" rx="12"/></clipPath><image x="${ax}" y="${ay}" width="${side}" height="${side}" preserveAspectRatio="xMidYMid slice" clip-path="url(#p${i})" href="${esc(photo)}"/>`
        : `<rect x="${ax}" y="${ay}" width="${side}" height="${side}" rx="12" fill="${isMe ? '#2f2871' : '#ffce3a'}"/>${text(ax + side / 2, ay + side / 2 + 7, 21, 800, isMe ? '#ffce3a' : '#2f2871', initialsOf(nameOf(id)), ' text-anchor="middle"')}`,
      role && `<rect x="${tx}" y="${y + 18}" width="${Math.min(room, Math.round(widthOf(role, 11.5)) + 14)}" height="20" rx="10" fill="${isMe ? '#2f2871' : '#dcd9ea'}"/>${text(tx + 7, y + 32, 11.5, 700, isMe ? '#ffce3a' : '#2f2871', role)}`,
      ...lines.map((line, n) => text(tx, y + 57 + n * 18, 15, 800, '#2f2871', line)),
      years && text(tx, y + 59 + lines.length * 18, 12, 600, '#55517a', cut(years, 12, room)),
      ...(layer ? [] : wrap(noteOf?.(id) ?? '', 11, CARD_W - 28, 3)).map((line, n) => text(x + 14, y + 114 + n * 14, 11, 500, '#55517a', line)),
      layer && text(x + 14, y + CARD_H - 12, 11, 700, '#5d429c', cut(layer, 11, CARD_W - 28)),
    ].filter(Boolean).join('')
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT}" role="img" aria-label="${esc(title)}"><rect width="${width}" height="${height}" fill="#faf7ef"/>${text(PAD + 16, HEADER / 2 + 10, 30, 800, '#2f2871', title)}<g transform="translate(${PAD} ${HEADER})"><g stroke="#dcd9ea" stroke-width="1.5" stroke-dasharray="6 6">${layout.rows.slice(1).map((r) => `<path d="M16 ${r.y - 36}H${layout.width - 16}"/>`).join('')}</g><g fill="none" stroke="#a19eb5" stroke-width="2" stroke-dasharray="6 5">${layout.siblingEdges.map((e) => `<path d="${esc(e.d)}"/>`).join('')}</g><g fill="none" stroke="#5a9178" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${layout.familyEdges.flatMap((e) => e.paths).map((d) => `<path d="${esc(d)}"/>`).join('')}</g>${layout.partnerEdges.map((e) => `<path d="M${e.x1} ${e.y1}L${e.x2} ${e.y2}" stroke="#c45d3a" stroke-width="3"/><circle cx="${(e.x1 + e.x2) / 2}" cy="${(e.y1 + e.y2) / 2}" r="5.5" fill="#c45d3a"/>`).join('')}${cards.join('')}</g>${text(PAD + 16, height - FOOTER / 2 + 5, 14, 600, '#55517a', footer)}</svg>`
}
