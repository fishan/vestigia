import type { Relative, RelativeRole } from './api.ts'

export const ME_ID = 'me'

export const CARD_W = 248
export const CARD_H = 152
const COUPLE_GAP = 28
const UNIT_GAP = 36
const ROW_GAP = 72
const PAD_X = 64
const PAD_Y = 56
const CORNER_R = 10

export const ROLE_GEN: Record<RelativeRole, number> = {
  great_great_grandparent: -4,
  great_grandparent: -3,
  grandparent: -2,
  grand_uncle_aunt: -2,
  parent: -1,
  aunt_uncle: -1,
  in_law_parent: -1,
  spouse: 0,
  sibling: 0,
  cousin: 0,
  in_law_peer: 0,
  child: 1,
  nephew_niece: 1,
  in_law_child: 1,
  grandchild: 2,
  great_grandchild: 3,
  other: 0,
}

export type TreeDirection = 'top-down' | 'bottom-up'

export type TreeNode = {
  id: string
  isMe: boolean
  rel?: Relative
  gen: number
  x: number
  y: number
}

export type PartnerEdge = {
  key: string
  a: string
  b: string
  kind: 'partner' | 'close'
  x1: number
  y1: number
  x2: number
  y2: number
}

export type FamilyEdge = {
  key: string
  parents: string[]
  children: string[]
  paths: string[]
}

export type SiblingEdge = {
  key: string
  members: string[]
  d: string
}

export type TreeRow = {
  gen: number
  y: number
  nodes: TreeNode[]
}

export type GraphData = {
  parentsOf: Map<string, string[]>
  childrenOf: Map<string, string[]>
  partnersOf: Map<string, string[]>
  siblingsOf: Map<string, string[]>
  genOf: Map<string, number>
}

export type TreeLayout = {
  width: number
  height: number
  nodes: TreeNode[]
  rows: TreeRow[]
  partnerEdges: PartnerEdge[]
  familyEdges: FamilyEdge[]
  siblingEdges: SiblingEdge[]
  graph: GraphData
}

const addEdge = (map: Map<string, Set<string>>, a: string, b: string) => {
  if (!a || !b || a === b) return
  let s = map.get(a)
  if (!s) { s = new Set(); map.set(a, s) }
  s.add(b)
}

/** Builds a clean normalized bidirectional family graph from `Relative[]` + `'me'`. */
export function buildFamilyGraph(items: Relative[]): GraphData {
  const valid = new Set<string>([ME_ID, ...items.map((r) => r.id)])
  const parents = new Map<string, Set<string>>()
  const children = new Map<string, Set<string>>()
  const partners = new Map<string, Set<string>>()
  const siblings = new Map<string, Set<string>>()

  const hasExplicitLinks = (r: Relative) =>
    Boolean((r.parent_ids && r.parent_ids.length) || (r.partner_ids && r.partner_ids.length) || (r.sibling_ids && r.sibling_ids.length))

  for (const r of items) {
    for (const pid of r.parent_ids ?? []) {
      if (valid.has(pid) && pid !== r.id) {
        addEdge(parents, r.id, pid)
        addEdge(children, pid, r.id)
      }
    }
    for (const sid of r.partner_ids ?? []) {
      if (valid.has(sid) && sid !== r.id) {
        addEdge(partners, r.id, sid)
        addEdge(partners, sid, r.id)
      }
    }
    for (const sib of r.sibling_ids ?? []) {
      if (valid.has(sib) && sib !== r.id) {
        addEdge(siblings, r.id, sib)
        addEdge(siblings, sib, r.id)
      }
    }
  }

  for (const r of items) {
    if (r.role === 'parent') {
      addEdge(parents, ME_ID, r.id)
      addEdge(children, r.id, ME_ID)
    }
    if (!hasExplicitLinks(r)) {
      if (r.role === 'spouse') {
        addEdge(partners, ME_ID, r.id)
        addEdge(partners, r.id, ME_ID)
      } else if (r.role === 'child') {
        addEdge(parents, r.id, ME_ID)
        addEdge(children, ME_ID, r.id)
      } else if (r.role === 'sibling') {
        addEdge(siblings, ME_ID, r.id)
        addEdge(siblings, r.id, ME_ID)
      }
    }
  }

  // Pair 'me''s two parents as partners automatically if neither has an explicit partner yet.
  const myParents = [...(parents.get(ME_ID) ?? [])]
  if (myParents.length === 2) {
    const [p1, p2] = myParents as [string, string]
    if (!(partners.get(p1)?.size) && !(partners.get(p2)?.size)) {
      addEdge(partners, p1, p2)
      addEdge(partners, p2, p1)
    }
  }

  // Shared-parent siblings
  for (const kids of children.values()) {
    const arr = [...kids]
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        addEdge(siblings, arr[i]!, arr[j]!)
        addEdge(siblings, arr[j]!, arr[i]!)
      }
    }
  }

  // BFS generation assignment from 'me' = 0
  const genOf = new Map<string, number>()
  const propagate = (start: string, startGen: number) => {
    const q: string[] = [start]
    genOf.set(start, startGen)
    while (q.length) {
      const u = q.shift()!
      const g = genOf.get(u)!
      for (const p of parents.get(u) ?? []) {
        if (!genOf.has(p)) { genOf.set(p, g - 1); q.push(p) }
      }
      for (const c of children.get(u) ?? []) {
        if (!genOf.has(c)) { genOf.set(c, g + 1); q.push(c) }
      }
      for (const pt of partners.get(u) ?? []) {
        if (!genOf.has(pt)) { genOf.set(pt, g); q.push(pt) }
      }
      for (const sb of siblings.get(u) ?? []) {
        if (!genOf.has(sb)) { genOf.set(sb, g); q.push(sb) }
      }
    }
  }

  propagate(ME_ID, 0)
  for (const r of items) {
    if (!genOf.has(r.id)) propagate(r.id, ROLE_GEN[r.role] ?? 0)
  }

  const toMap = (m: Map<string, Set<string>>) => new Map([...valid].map((id) => [id, [...(m.get(id) ?? [])]]))
  return {
    parentsOf: toMap(parents),
    childrenOf: toMap(children),
    partnersOf: toMap(partners),
    siblingsOf: toMap(siblings),
    genOf,
  }
}

type Unit = {
  id: string
  members: string[]
  gen: number
  width: number
  x: number
}

const unitWidth = (n: number) => n * CARD_W + Math.max(0, n - 1) * COUPLE_GAP

/** Draws a crisp rounded orthogonal vertical->horizontal->vertical SVG path in either top-down or bottom-up direction. */
function elbowPath(x1: number, y1: number, busY: number, x2: number, y2: number): string {
  const dx = x2 - x1
  if (Math.abs(dx) < 1) return `M ${x1} ${y1} V ${y2}`
  const hDir = dx > 0 ? 1 : -1
  const dy1 = busY - y1
  const dy2 = y2 - busY
  const vDir1 = dy1 >= 0 ? 1 : -1
  const vDir2 = dy2 >= 0 ? 1 : -1
  const r1 = Math.min(CORNER_R, Math.abs(dx) / 2, Math.abs(dy1))
  const r2 = Math.min(CORNER_R, Math.abs(dx) / 2, Math.abs(dy2))
  return [
    `M ${x1} ${y1}`,
    `V ${busY - vDir1 * r1}`,
    `Q ${x1} ${busY} ${x1 + hDir * r1} ${busY}`,
    `H ${x2 - hDir * r2}`,
    `Q ${x2} ${busY} ${x2} ${busY + vDir2 * r2}`,
    `V ${y2}`,
  ].join(' ')
}

/**
 * Balanced, zero-overlap, crossing-free family tree layout supporting both:
 * - `'top-down'` (classic genealogy chart: ancestors on top, descendants below)
 * - `'bottom-up'` (living tree: roots/ancestors at the bottom, children/crown at the top)
 */
export function computeTreeLayout(items: Relative[], direction: TreeDirection = 'top-down'): TreeLayout {
  const graph = buildFamilyGraph(items)
  const relById = new Map(items.map((r) => [r.id, r]))
  const allIds = [ME_ID, ...items.map((r) => r.id)]

  const gens = [...new Set([...graph.genOf.values()])].sort((a, b) => a - b)
  const byGen = new Map<number, string[]>()
  for (const g of gens) byGen.set(g, [])
  for (const id of allIds) byGen.get(graph.genOf.get(id)!)!.push(id)

  // Group into partner units per generation.
  // Inside a couple `[a, b]`, place the member whose parents are on the LEFT first (so lines don't cross!).
  const unitsByGen = new Map<number, Unit[]>()
  const unitOf = new Map<string, Unit>()

  for (const g of gens) {
    const ids = byGen.get(g)!
    const placed = new Set<string>()
    const units: Unit[] = []
    for (const id of ids) {
      if (placed.has(id)) continue
      const sameGenPartners = (graph.partnersOf.get(id) ?? []).filter((p) => graph.genOf.get(p) === g && !placed.has(p))
      // If a person has 2+ spouses, put them between their first two spouses so lines connect cleanly side-by-side!
      const members = sameGenPartners.length >= 2
        ? [sameGenPartners[0]!, id, ...sameGenPartners.slice(1)]
        : [id, ...sameGenPartners]
      for (const m of members) placed.add(m)
      const u: Unit = { id: members.join('+'), members, gen: g, width: unitWidth(members.length), x: 0 }
      units.push(u)
      for (const m of members) unitOf.set(m, u)
    }
    unitsByGen.set(g, units)
  }

  // Compute descendant subtree width for each unit (bottom-up) so children always have exact breathing room.
  const childUnitsOf = (u: Unit): Unit[] => {
    const kids = new Set<Unit>()
    for (const m of u.members) {
      for (const c of graph.childrenOf.get(m) ?? []) {
        const cu = unitOf.get(c)
        if (cu && cu.gen > u.gen) kids.add(cu)
      }
    }
    return [...kids]
  }
  const parentUnitsOf = (u: Unit): Unit[] => {
    const ps = new Set<Unit>()
    for (const m of u.members) {
      for (const p of graph.parentsOf.get(m) ?? []) {
        const pu = unitOf.get(p)
        if (pu && pu.gen < u.gen) ps.add(pu)
      }
    }
    return [...ps]
  }

  // 1. Determine a clean, crossing-minimized left-to-right unit order in every generation.
  //    First seed by lineage relative to 'me' (maternal side left, shared core center, paternal side right, spouse's family far right).
  const ancestorsOf = (startId: string): Set<string> => {
    const out = new Set<string>()
    const q = [startId]
    while (q.length) {
      const cur = q.shift()!
      for (const p of graph.parentsOf.get(cur) ?? []) {
        if (!out.has(p)) { out.add(p); q.push(p) }
      }
    }
    return out
  }
  const descendantsOf = (startIds: Iterable<string>): Set<string> => {
    const out = new Set<string>()
    const q = [...startIds]
    for (const id of q) out.add(id)
    while (q.length) {
      const cur = q.shift()!
      for (const c of graph.childrenOf.get(cur) ?? []) {
        if (!out.has(c)) { out.add(c); q.push(c) }
      }
      for (const pt of graph.partnersOf.get(cur) ?? []) {
        if (!out.has(pt)) { out.add(pt); q.push(pt) }
      }
    }
    return out
  }

  const myParents = graph.parentsOf.get(ME_ID) ?? []
  const leftAnc = myParents[0] ? new Set([myParents[0], ...ancestorsOf(myParents[0])]) : new Set<string>()
  const rightAnc = myParents[1] ? new Set([myParents[1], ...ancestorsOf(myParents[1])]) : new Set<string>()
  const spouseAnc = new Set((graph.partnersOf.get(ME_ID) ?? []).flatMap((p) => [p, ...ancestorsOf(p)]))
  const leftSide = descendantsOf([...leftAnc].filter((id) => id !== myParents[0]))
  const rightSide = descendantsOf([...rightAnc].filter((id) => id !== myParents[1]))
  const myCore = descendantsOf(myParents)

  const lineageScore = (u: Unit): number => {
    const inLeft = u.members.some((m) => leftAnc.has(m))
    const inRight = u.members.some((m) => rightAnc.has(m))
    const inSpouse = u.members.some((m) => spouseAnc.has(m))
    const isMeUnit = u.members.includes(ME_ID)
    if (inLeft && inRight) return 0
    if (isMeUnit) return 0.25
    if (inLeft) return -2
    if (inRight) return 2
    if (inSpouse) return 3
    if (u.members.some((m) => myCore.has(m))) return -0.1
    if (u.members.some((m) => leftSide.has(m))) return -1.5
    if (u.members.some((m) => rightSide.has(m))) return 1.5
    return 4
  }

  for (const g of gens) {
    unitsByGen.get(g)!.sort((a, b) => lineageScore(a) - lineageScore(b) || a.id.localeCompare(b.id))
  }

  // Sugiyama barycenter sweeps + adjacent-swap crossing reduction so branches don't tangle.
  const indexInRow = (g: number) => {
    const map = new Map<string, number>()
    unitsByGen.get(g)!.forEach((u, i) => map.set(u.id, i))
    return map
  }

  const countCrossingsBetween = (upperGen: number, lowerGen: number): number => {
    const uIdx = indexInRow(upperGen)
    const lIdx = indexInRow(lowerGen)
    const edges: [number, number][] = []
    for (const u of unitsByGen.get(upperGen)!) {
      const ui = uIdx.get(u.id)!
      for (const c of childUnitsOf(u)) {
        const li = lIdx.get(c.id)
        if (li !== undefined) edges.push([ui, li])
      }
    }
    let crossings = 0
    for (let i = 0; i < edges.length; i++) {
      for (let j = i + 1; j < edges.length; j++) {
        const [u1, l1] = edges[i]!
        const [u2, l2] = edges[j]!
        if ((u1 < u2 && l1 > l2) || (u1 > u2 && l1 < l2)) crossings++
      }
    }
    return crossings
  }

  for (let sweep = 0; sweep < 8; sweep++) {
    // Top-down barycenter sort
    for (let gi = 1; gi < gens.length; gi++) {
      const g = gens[gi]!
      const prevIdx = indexInRow(gens[gi - 1]!)
      const units = unitsByGen.get(g)!
      const score = new Map<string, number>()
      units.forEach((u, idx) => {
        const ps = parentUnitsOf(u).map((p) => prevIdx.get(p.id)).filter((v): v is number => v !== undefined)
        score.set(u.id, ps.length ? ps.reduce((s, v) => s + v, 0) / ps.length : idx + lineageScore(u) * 0.05)
      })
      units.sort((a, b) => (score.get(a.id)! - score.get(b.id)!) || (lineageScore(a) - lineageScore(b)))
    }
    // Bottom-up barycenter sort
    for (let gi = gens.length - 2; gi >= 0; gi--) {
      const g = gens[gi]!
      const nextIdx = indexInRow(gens[gi + 1]!)
      const units = unitsByGen.get(g)!
      const score = new Map<string, number>()
      units.forEach((u, idx) => {
        const ks = childUnitsOf(u).map((c) => nextIdx.get(c.id)).filter((v): v is number => v !== undefined)
        score.set(u.id, ks.length ? ks.reduce((s, v) => s + v, 0) / ks.length : idx + lineageScore(u) * 0.05)
      })
      units.sort((a, b) => (score.get(a.id)! - score.get(b.id)!) || (lineageScore(a) - lineageScore(b)))
    }
    // Adjacent-swap greedy crossing elimination
    for (let gi = 0; gi < gens.length; gi++) {
      const g = gens[gi]!
      const units = unitsByGen.get(g)!
      const rowCrossings = () =>
        (gi > 0 ? countCrossingsBetween(gens[gi - 1]!, g) : 0) +
        (gi < gens.length - 1 ? countCrossingsBetween(g, gens[gi + 1]!) : 0)
      for (let i = 0; i < units.length - 1; i++) {
        const before = rowCrossings()
        ;[units[i], units[i + 1]] = [units[i + 1]!, units[i]!]
        const after = rowCrossings()
        if (after > before) {
          ;[units[i], units[i + 1]] = [units[i + 1]!, units[i]!]
        }
      }
    }
  }

  // 2. Seed initial X positions respecting the crossing-free order (centered symmetrically around 0 on every row).
  for (const g of gens) {
    const units = unitsByGen.get(g)!
    const total = units.reduce((s, u) => s + u.width, 0) + Math.max(0, units.length - 1) * UNIT_GAP
    let cursor = -total / 2
    for (const u of units) {
      u.x = cursor + u.width / 2
      cursor += u.width + UNIT_GAP
    }
  }

  // Order-preserving symmetric overlap resolver: keeps the crossing-free order intact AND never drifts left/right!
  const packRowInOrder = (units: Unit[]) => {
    if (units.length <= 1) return
    const desired = units.map((u) => u.x)
    // Pool Adjacent Violators (isotonic regression) finds the EXACT least-squares closest non-overlapping positions!
    // Every block of touching units centers symmetrically on the mean of their desired positions.
    const blocks: { start: number; end: number; sumShift: number; count: number; width: number }[] = []
    for (let i = 0; i < units.length; i++) {
      const u = units[i]!
      blocks.push({ start: i, end: i, sumShift: desired[i]!, count: 1, width: u.width })
      while (blocks.length >= 2) {
        const b = blocks[blocks.length - 1]!
        const a = blocks[blocks.length - 2]!
        const aCenter = a.sumShift / a.count
        const bCenter = b.sumShift / b.count
        const aRight = aCenter + a.width / 2
        const bLeft = bCenter - b.width / 2
        if (aRight + UNIT_GAP <= bLeft + 0.01) break
        // Merge blocks a and b: compute optimal merged center minimizing sum of squared displacements
        blocks.pop()
        const mergedWidth = a.width + UNIT_GAP + b.width
        // Relative offset of each member inside the merged block from merged center:
        // a members sit at (-mergedWidth/2 + a.width/2) relative to mergedCenter, so each wants mergedCenter = desired_i - offset_i
        let sumTarget = 0
        let off = -mergedWidth / 2
        for (let k = a.start; k <= b.end; k++) {
          const uk = units[k]!
          const memberCenterOff = off + uk.width / 2
          sumTarget += desired[k]! - memberCenterOff
          off += uk.width + UNIT_GAP
        }
        a.end = b.end
        a.width = mergedWidth
        a.count = b.end - a.start + 1
        a.sumShift = sumTarget
      }
    }
    for (const blk of blocks) {
      const center = blk.sumShift / blk.count
      let cursor = center - blk.width / 2
      for (let k = blk.start; k <= blk.end; k++) {
        const uk = units[k]!
        uk.x = cursor + uk.width / 2
        cursor += uk.width + UNIT_GAP
      }
    }
  }

  // Inside any couple unit [a, b], orient members left-to-right to match their parents' X (eliminates crossed lines!)
  const orientCouples = () => {
    for (const g of gens) {
      for (const u of unitsByGen.get(g)!) {
        if (u.members.length !== 2) continue
        const [a, b] = u.members as [string, string]
        const px = (id: string) => {
          const ps = graph.parentsOf.get(id) ?? []
          const xs = ps.map((p) => unitOf.get(p)?.x).filter((v): v is number => v !== undefined)
          return xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null
        }
        const ax = px(a)
        const bx = px(b)
        if (ax !== null && bx !== null && ax > bx) {
          u.members = [b, a]
        } else if (ax === null && bx !== null && bx < u.x) {
          u.members = [b, a]
        } else if (ax !== null && bx === null && ax > u.x) {
          u.members = [b, a]
        }
      }
    }
  }

  // 3. Iterative top-down & bottom-up symmetric least-squares relaxation (14 passes)
  //    Centers every parent couple above its children and every child beneath its parents without introducing crossings.
  for (let pass = 0; pass < 14; pass++) {
    orientCouples()
    // Bottom-up: center parents over their children
    for (let gi = gens.length - 1; gi >= 0; gi--) {
      const units = unitsByGen.get(gens[gi]!)!
      for (const u of units) {
        const kids = childUnitsOf(u)
        const ps = parentUnitsOf(u)
        if (kids.length) {
          const left = Math.min(...kids.map((k) => k.x))
          const right = Math.max(...kids.map((k) => k.x))
          const childMid = (left + right) / 2
          if (ps.length) {
            const pAvg = ps.reduce((s, p) => s + p.x, 0) / ps.length
            u.x = childMid * 0.65 + pAvg * 0.35
          } else {
            u.x = childMid
          }
        }
      }
      packRowInOrder(units)
    }
    // Top-down: center children beneath their parents
    for (const g of gens) {
      const units = unitsByGen.get(g)!
      for (const u of units) {
        const ps = parentUnitsOf(u)
        const kids = childUnitsOf(u)
        if (ps.length) {
          const pAvg = ps.reduce((s, p) => s + p.x, 0) / ps.length
          if (kids.length) {
            const left = Math.min(...kids.map((k) => k.x))
            const right = Math.max(...kids.map((k) => k.x))
            const childMid = (left + right) / 2
            u.x = pAvg * 0.55 + childMid * 0.45
          } else {
            u.x = pAvg
          }
        }
      }
      packRowInOrder(units)
    }
  }
  orientCouples()
  for (const g of gens) packRowInOrder(unitsByGen.get(g)!)

  // 3. Shift all units so the entire tree is cleanly padded inside [PAD_X .. width - PAD_X]
  let minLeft = Infinity
  let maxRight = -Infinity
  for (const g of gens) {
    for (const u of unitsByGen.get(g)!) {
      minLeft = Math.min(minLeft, u.x - u.width / 2)
      maxRight = Math.max(maxRight, u.x + u.width / 2)
    }
  }
  const shiftX = PAD_X - (Number.isFinite(minLeft) ? minLeft : 0)
  const width = Math.max(CARD_W + PAD_X * 2, (Number.isFinite(maxRight) ? maxRight - minLeft : CARD_W) + PAD_X * 2)
  const height = gens.length * CARD_H + Math.max(0, gens.length - 1) * ROW_GAP + PAD_Y * 2

  const nodeMap = new Map<string, TreeNode>()
  const rows: TreeRow[] = []
  const displayGens = direction === 'bottom-up' ? [...gens].reverse() : gens

  displayGens.forEach((g, rowIdx) => {
    const y = PAD_Y + rowIdx * (CARD_H + ROW_GAP)
    const rowNodes: TreeNode[] = []
    for (const u of unitsByGen.get(g)!) {
      const startX = u.x + shiftX - u.width / 2
      u.members.forEach((id, mIdx) => {
        const node: TreeNode = {
          id,
          isMe: id === ME_ID,
          rel: relById.get(id),
          gen: g,
          x: Math.round(startX + mIdx * (CARD_W + COUPLE_GAP)),
          y: Math.round(y),
        }
        nodeMap.set(id, node)
        rowNodes.push(node)
      })
    }
    rows.push({ gen: g, y: Math.round(y), nodes: rowNodes })
  })

  // 4. Partner & close-person (non-blood) edges
  const partnerEdges: PartnerEdge[] = []
  const seenPartners = new Set<string>()
  for (const id of allIds) {
    const a = nodeMap.get(id)!
    for (const pid of graph.partnersOf.get(id) ?? []) {
      const key = [id, pid].sort().join(':')
      if (seenPartners.has(key)) continue
      seenPartners.add(key)
      const b = nodeMap.get(pid)
      if (!b) continue
      const [left, right] = a.x <= b.x ? [a, b] : [b, a]
      const isClose = relById.get(left.id)?.role === 'other' || relById.get(right.id)?.role === 'other'
      partnerEdges.push({
        key,
        a: left.id,
        b: right.id,
        kind: isClose ? 'close' : 'partner',
        x1: left.x + CARD_W,
        y1: left.y + CARD_H / 2,
        x2: right.x,
        y2: right.y + CARD_H / 2,
      })
    }
  }

  // 5. Parent -> Child smooth rounded-elbow branches (respects both top-down and bottom-up directions)
  const familyGroups = new Map<string, { parents: string[]; children: string[] }>()
  for (const id of allIds) {
    const ps = [...(graph.parentsOf.get(id) ?? [])].sort()
    if (!ps.length) continue
    const key = ps.join('+')
    let fg = familyGroups.get(key)
    if (!fg) { fg = { parents: ps, children: [] }; familyGroups.set(key, fg) }
    fg.children.push(id)
  }

  const bandCounter = new Map<number, number>()
  const familyEdges: FamilyEdge[] = []

  // Sort family groups left-to-right by parent anchor X so bus staggering is visually calm
  const orderedGroups = [...familyGroups.entries()].map(([key, fg]) => {
    const pNodes = fg.parents.map((id) => nodeMap.get(id)).filter((n): n is TreeNode => Boolean(n))
    const avgX = pNodes.reduce((s, n) => s + n.x + CARD_W / 2, 0) / Math.max(1, pNodes.length)
    return { key, fg, avgX }
  }).sort((a, b) => a.avgX - b.avgX)

  const up = direction === 'bottom-up'
  for (const { key, fg } of orderedGroups) {
    const pNodes = fg.parents.map((id) => nodeMap.get(id)).filter((n): n is TreeNode => Boolean(n))
    const cNodes = fg.children.map((id) => nodeMap.get(id)).filter((n): n is TreeNode => Boolean(n))
    if (!pNodes.length || !cNodes.length) continue

    const paths: string[] = []
    let anchorX: number
    let anchorY: number

    if (pNodes.length === 2) {
      const [p1, p2] = pNodes[0]!.x <= pNodes[1]!.x ? [pNodes[0]!, pNodes[1]!] : [pNodes[1]!, pNodes[0]!]
      const adjacentCouple = Math.abs(p1.y - p2.y) < 1 && Math.abs((p1.x + CARD_W) - p2.x) <= COUPLE_GAP + 4
      if (adjacentCouple) {
        anchorX = (p1.x + CARD_W + p2.x) / 2
        anchorY = p1.y + CARD_H / 2
      } else {
        const x1 = p1.x + CARD_W / 2
        const y1 = up ? p1.y : p1.y + CARD_H
        const x2 = p2.x + CARD_W / 2
        const y2 = up ? p2.y : p2.y + CARD_H
        const mergeY = up ? Math.min(y1, y2) - 14 : Math.max(y1, y2) + 14
        anchorX = (x1 + x2) / 2
        anchorY = mergeY
        paths.push(`M ${x1} ${y1} V ${mergeY} H ${x2} V ${y2}`)
      }
    } else {
      anchorX = pNodes[0]!.x + CARD_W / 2
      anchorY = up ? pNodes[0]!.y : pNodes[0]!.y + CARD_H
    }

    const childEdgeY = up ? Math.max(...cNodes.map((c) => c.y + CARD_H)) : Math.min(...cNodes.map((c) => c.y))
    const band = Math.round(childEdgeY)
    const idx = bandCounter.get(band) ?? 0
    bandCounter.set(band, idx + 1)
    const offsets = [0, -10, 10, -20, 20]
    const busY = up
      ? Math.round(Math.min(anchorY - 14, childEdgeY + ROW_GAP / 2 + offsets[idx % offsets.length]!))
      : Math.round(Math.max(anchorY + 14, childEdgeY - ROW_GAP / 2 + offsets[idx % offsets.length]!))

    for (const c of cNodes) {
      const cx = c.x + CARD_W / 2
      const cy = up ? c.y + CARD_H : c.y
      paths.push(elbowPath(anchorX, anchorY, busY, cx, cy))
    }

    familyEdges.push({ key, parents: fg.parents, children: fg.children, paths })
  }

  // 6. Explicit sibling connectors (when no shared parent exists in tree)
  const siblingEdges: SiblingEdge[] = []
  const seenSibPair = new Set<string>()
  for (const id of allIds) {
    const a = nodeMap.get(id)!
    const aParents = new Set(graph.parentsOf.get(id) ?? [])
    for (const sid of graph.siblingsOf.get(id) ?? []) {
      const pairKey = [id, sid].sort().join('~')
      if (seenSibPair.has(pairKey)) continue
      seenSibPair.add(pairKey)
      const b = nodeMap.get(sid)
      if (!b || Math.abs(a.y - b.y) > 1) continue
      const sharesParent = (graph.parentsOf.get(sid) ?? []).some((p) => aParents.has(p))
      if (sharesParent) continue
      const ax = a.x + CARD_W / 2
      const bx = b.x + CARD_W / 2
      const edgeY = up ? a.y + CARD_H : a.y
      const archY = up ? edgeY + 18 : edgeY - 18
      siblingEdges.push({ key: pairKey, members: [id, sid], d: `M ${ax} ${edgeY} V ${archY} H ${bx} V ${edgeY}` })
    }
  }

  return {
    width: Math.round(width),
    height: Math.round(height),
    nodes: [...nodeMap.values()],
    rows,
    partnerEdges,
    familyEdges,
    siblingEdges,
    graph,
  }
}
