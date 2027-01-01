import { CARD_H, CARD_W, type TreeLayout } from './treeLayout.ts'

export type ExportTreeOptions = {
  layout: TreeLayout
  title: string
  footer: string
  nameOf: (id: string) => string
  roleOf: (id: string) => string
  yearsOf: (id: string) => string
  layerLabelOf: (id: string) => string | null
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase()
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width <= maxW || !line) {
      line = test
    } else {
      lines.push(line)
      line = w
      if (lines.length === maxLines - 1) break
    }
  }
  if (line && lines.length < maxLines) lines.push(line)
  return lines
}

/** Renders the entire family tree locally onto a high-res PNG and downloads it (zero data sent to any server). */
export function downloadTreePng(opts: ExportTreeOptions): void {
  const { layout, title, footer, nameOf, roleOf, yearsOf, layerLabelOf } = opts
  const headerH = 84
  const footerH = 48
  const pad = 28
  const worldW = layout.width + pad * 2
  const worldH = layout.height + headerH + footerH
  const scale = Math.min(2, Math.max(1, 3800 / Math.max(worldW, worldH)))

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(worldW * scale)
  canvas.height = Math.round(worldH * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.scale(scale, scale)

  // Warm parchment background
  ctx.fillStyle = '#faf7ef'
  ctx.fillRect(0, 0, worldW, worldH)

  // Header
  ctx.fillStyle = '#2f2871'
  ctx.font = '800 30px system-ui, -apple-system, Segoe UI, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, pad + 16, headerH / 2)

  ctx.save()
  ctx.translate(pad, headerH)

  // Subtle dashed horizontal generation divider lines
  ctx.save()
  ctx.strokeStyle = 'rgba(47, 40, 113, 0.16)'
  ctx.lineWidth = 1.5
  ctx.setLineDash([6, 6])
  for (const row of layout.rows.slice(1)) {
    const y = row.y - 36
    ctx.beginPath()
    ctx.moveTo(16, y)
    ctx.lineTo(layout.width - 16, y)
    ctx.stroke()
  }
  ctx.restore()

  // Sibling lines
  ctx.save()
  ctx.strokeStyle = 'rgba(85, 81, 122, 0.55)'
  ctx.lineWidth = 2
  ctx.setLineDash([6, 5])
  for (const e of layout.siblingEdges) ctx.stroke(new Path2D(e.d))
  ctx.restore()

  // Parent -> child branches
  ctx.save()
  ctx.strokeStyle = 'rgba(44, 114, 84, 0.78)'
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const e of layout.familyEdges) {
    for (const d of e.paths) ctx.stroke(new Path2D(d))
  }
  ctx.restore()

  // Partner lines & marriage dots
  for (const e of layout.partnerEdges) {
    ctx.save()
    ctx.strokeStyle = '#c45d3a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(e.x1, e.y1)
    ctx.lineTo(e.x2, e.y2)
    ctx.stroke()
    ctx.fillStyle = '#c45d3a'
    ctx.beginPath()
    ctx.arc((e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2, 5.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Cards
  for (const node of layout.nodes) {
    const { x, y, isMe, gen } = node
    const layerTag = layerLabelOf(node.id)
    const bg = isMe ? '#ffce3a' : layerTag ? '#f5f0ff' : gen < 0 ? '#fff9ec' : gen === 0 ? '#eefaf2' : '#eef5ff'
    const topBar = isMe ? '#2f2871' : layerTag ? '#7c62b5' : gen < 0 ? '#d48938' : gen === 0 ? '#2c8f63' : '#4a7fc7'

    ctx.save()
    ctx.shadowColor = 'rgba(33, 28, 75, 0.12)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 3
    roundRect(ctx, x, y, CARD_W, CARD_H, 14)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.restore()

    // Top accent stripe clipped to rounded card
    ctx.save()
    roundRect(ctx, x, y, CARD_W, CARD_H, 14)
    ctx.clip()
    ctx.fillStyle = topBar
    ctx.fillRect(x, y, CARD_W, 5)
    ctx.restore()

    // Card border
    ctx.save()
    roundRect(ctx, x, y, CARD_W, CARD_H, 14)
    ctx.strokeStyle = isMe ? '#2f2871' : layerTag ? '#7c62b5' : 'rgba(47, 40, 113, 0.22)'
    ctx.lineWidth = isMe ? 2.2 : 1.6
    if (layerTag) ctx.setLineDash([6, 4])
    ctx.stroke()
    ctx.restore()

    // Monogram square
    const avX = x + 14
    const avY = y + 26
    const avS = 56
    roundRect(ctx, avX, avY, avS, avS, 11)
    ctx.fillStyle = isMe ? '#2f2871' : '#ffce3a'
    ctx.fill()
    ctx.fillStyle = isMe ? '#ffce3a' : '#2f2871'
    ctx.font = '800 19px system-ui, -apple-system, Segoe UI, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(initialsOf(nameOf(node.id)), avX + avS / 2, avY + avS / 2)

    // Text column
    const tx = avX + avS + 12
    const maxW = CARD_W - (tx - x) - 12
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'

    // Role pill
    const role = roleOf(node.id)
    ctx.font = '700 11.5px system-ui, -apple-system, Segoe UI, sans-serif'
    const roleClip = role.length > 22 ? `${role.slice(0, 21)}…` : role
    const pillW = Math.min(maxW, ctx.measureText(roleClip).width + 14)
    roundRect(ctx, tx, y + 18, pillW, 20, 10)
    ctx.fillStyle = isMe ? '#2f2871' : 'rgba(47, 40, 113, 0.1)'
    ctx.fill()
    ctx.fillStyle = isMe ? '#ffce3a' : '#2f2871'
    ctx.fillText(roleClip, tx + 7, y + 22)

    // Name (up to 2 lines)
    ctx.fillStyle = '#2f2871'
    ctx.font = '800 15px system-ui, -apple-system, Segoe UI, sans-serif'
    const lines = wrapLines(ctx, nameOf(node.id), maxW, 2)
    lines.forEach((ln, idx) => ctx.fillText(ln, tx, y + 44 + idx * 18))

    // Years / layer label
    const yrs = yearsOf(node.id)
    if (yrs) {
      ctx.fillStyle = '#55517a'
      ctx.font = '600 12px system-ui, -apple-system, Segoe UI, sans-serif'
      ctx.fillText(yrs, tx, y + 46 + lines.length * 18)
    }
    if (layerTag) {
      ctx.fillStyle = '#5d429c'
      ctx.font = '700 11px system-ui, -apple-system, Segoe UI, sans-serif'
      ctx.fillText(layerTag, x + 14, y + CARD_H - 20)
    }
  }

  ctx.restore()

  // Archival footer
  ctx.fillStyle = '#55517a'
  ctx.font = '600 14px system-ui, -apple-system, Segoe UI, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(footer, pad + 16, worldH - footerH / 2)

  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'vestigia-family-tree.png'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }, 'image/png')
}
