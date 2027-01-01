import type { Relative, RelativeRole } from './api.ts'
import { buildFamilyGraph, ME_ID } from './treeLayout.ts'

export type SharedTreeLayer = {
  person: { id: string; name: string; avatar: string | null }
  items: Relative[]
}

export type LayerAnchor = {
  myId: string
  theirId: string
}

export type LayerMeta = {
  ownerId: string
  ownerName: string
  sourceId: string
  sourceRel: Relative
}

const norm = (v: string) => v.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim()

function namesMatch(a: string, b: string): boolean {
  const na = norm(a)
  const nb = norm(b)
  if (!na || !nb) return false
  if (na === nb) return true
  const wa = na.split(' ').filter((w) => w.length >= 3)
  const wb = nb.split(' ').filter((w) => w.length >= 3)
  if (!wa.length || !wb.length) return false
  const overlap = wa.filter((w) => wb.some((x) => x.startsWith(w.slice(0, Math.max(3, w.length - 1))) || w.startsWith(x.slice(0, Math.max(3, x.length - 1)))))
  return overlap.length >= Math.min(2, wa.length, wb.length) && (wa.length >= 2 || wb.length >= 2 ? overlap.length >= 1 : overlap.length === 1 && na === nb)
}

function roleForGen(gen: number): RelativeRole {
  if (gen <= -4) return 'great_great_grandparent'
  if (gen === -3) return 'great_grandparent'
  if (gen === -2) return 'grandparent'
  if (gen === -1) return 'aunt_uncle'
  if (gen === 0) return 'cousin'
  if (gen === 1) return 'nephew_niece'
  if (gen === 2) return 'grandchild'
  if (gen >= 3) return 'great_grandchild'
  return 'other'
}

/** Finds the most natural automatic anchor point connecting `myItems` with a close person's shared tree. */
export function detectDefaultAnchor(myItems: Relative[], myUserId: string, layer: SharedTreeLayer): LayerAnchor | null {
  // 1. Direct bridge: I have a card linked to this close person's Vestigia account
  const direct = myItems.find((r) => r.person_ids.includes(layer.person.id))
  if (direct) return { myId: direct.id, theirId: ME_ID }

  // 2. Reverse bridge: their tree has a card linked to my Vestigia account
  const reverse = layer.items.find((r) => r.person_ids.includes(myUserId))
  if (reverse) return { myId: ME_ID, theirId: reverse.id }

  // 3. Name match with the layer owner themselves
  const ownerByName = myItems.find((r) => namesMatch(r.name, layer.person.name))
  if (ownerByName) return { myId: ownerByName.id, theirId: ME_ID }

  // 4. Shared ancestor / common relative (e.g. half-sister sharing our common father!)
  for (const mine of myItems) {
    for (const theirs of layer.items) {
      if (namesMatch(mine.name, theirs.name)) {
        if (!mine.years || !theirs.years || mine.years.slice(0, 4) === theirs.years.slice(0, 4)) {
          return { myId: mine.id, theirId: theirs.id }
        }
      }
    }
  }
  return null
}

/** Counts how many new (non-duplicate) people a layer would add to `myItems`. */
export function countNewInLayer(myItems: Relative[], myUserId: string, layer: SharedTreeLayer, anchor: LayerAnchor | null): number {
  if (!anchor) return layer.items.length
  const res = composeTreeWithLayers(myItems, myUserId, [{ layer, anchor }])
  return res.addedCountByLayer.get(layer.person.id) ?? 0
}

/**
 * Non-destructively overlays enabled close-person family tree layers on top of `myItems`.
 * Never mutates `myItems`: all overlaid relatives receive virtual IDs `layer:<ownerId>:<theirId>`
 * and metadata in `layerMeta` so they render with distinct styling and can be toggled off cleanly.
 */
export function composeTreeWithLayers(
  myItems: Relative[],
  myUserId: string,
  enabled: { layer: SharedTreeLayer; anchor: LayerAnchor }[],
): { items: Relative[]; layerMeta: Map<string, LayerMeta>; addedCountByLayer: Map<string, number> } {
  const combined: Relative[] = myItems.map((r) => ({
    ...r,
    parent_ids: r.parent_ids ? [...r.parent_ids] : undefined,
    partner_ids: r.partner_ids ? [...r.partner_ids] : undefined,
    sibling_ids: r.sibling_ids ? [...r.sibling_ids] : undefined,
  }))
  const layerMeta = new Map<string, LayerMeta>()
  const addedCountByLayer = new Map<string, number>()

  for (const { layer, anchor } of enabled) {
    const myGraph = buildFamilyGraph(combined)
    const theirGraph = buildFamilyGraph(layer.items)
    const myById = new Map(combined.map((r) => [r.id, r]))
    const theirById = new Map(layer.items.map((r) => [r.id, r]))

    if (anchor.myId !== ME_ID && !myById.has(anchor.myId)) continue
    if (anchor.theirId !== ME_ID && !theirById.has(anchor.theirId)) continue

    const myAnchorGen = myGraph.genOf.get(anchor.myId) ?? 0
    const theirAnchorGen = theirGraph.genOf.get(anchor.theirId) ?? 0
    const genShift = myAnchorGen - theirAnchorGen

    // Map each node id in `layer` -> id in `combined` (either an existing node or a new virtual layer node)
    const idMap = new Map<string, string>()
    idMap.set(anchor.theirId, anchor.myId)

    const allTheirIds = [ME_ID, ...layer.items.map((r) => r.id)]

    // Pre-match obvious existing nodes so we never create duplicate cards on screen
    for (const tId of allTheirIds) {
      if (idMap.has(tId)) continue
      const expectedGen = (theirGraph.genOf.get(tId) ?? 0) + genShift
      if (tId === ME_ID) {
        const direct = combined.find((r) => r.person_ids.includes(layer.person.id))
        if (direct) { idMap.set(ME_ID, direct.id); continue }
        const byName = combined.find((r) => (myGraph.genOf.get(r.id) ?? 0) === expectedGen && namesMatch(r.name, layer.person.name))
        if (byName) { idMap.set(ME_ID, byName.id); continue }
      } else {
        const tr = theirById.get(tId)!
        if (tr.person_ids.includes(myUserId)) { idMap.set(tId, ME_ID); continue }
        const byName = combined.find((r) => (myGraph.genOf.get(r.id) ?? 0) === expectedGen && namesMatch(r.name, tr.name))
        if (byName) { idMap.set(tId, byName.id); continue }
      }
    }

    // Create virtual nodes for every unmatched node reachable from `anchor.theirId`
    const visited = new Set<string>([anchor.theirId])
    const queue: string[] = [anchor.theirId]
    while (queue.length) {
      const cur = queue.shift()!
      const neighbors = [
        ...(theirGraph.parentsOf.get(cur) ?? []),
        ...(theirGraph.childrenOf.get(cur) ?? []),
        ...(theirGraph.partnersOf.get(cur) ?? []),
        ...(theirGraph.siblingsOf.get(cur) ?? []),
      ]
      for (const n of neighbors) {
        if (!visited.has(n)) {
          visited.add(n)
          queue.push(n)
        }
      }
    }

    let added = 0
    for (const tId of visited) {
      if (idMap.has(tId)) continue
      const vid = `layer:${layer.person.id}:${tId}`
      idMap.set(tId, vid)
      const expectedGen = (theirGraph.genOf.get(tId) ?? 0) + genShift
      const tr = tId === ME_ID ? null : theirById.get(tId)!
      const sourceRel: Relative = tr
        ? { ...tr, id: vid, role: roleForGen(expectedGen), person_ids: [], parent_ids: [], partner_ids: [], sibling_ids: [] }
        : { id: vid, role: roleForGen(expectedGen), label: '', name: layer.person.name, years: '', note: '', person_ids: [layer.person.id], parent_ids: [], partner_ids: [], sibling_ids: [] }
      combined.push(sourceRel)
      myById.set(vid, sourceRel)
      layerMeta.set(vid, { ownerId: layer.person.id, ownerName: layer.person.name, sourceId: tId, sourceRel })
      added++
    }
    addedCountByLayer.set(layer.person.id, added)

    // Wire parent/partner/sibling edges for every node in `visited` onto `combined`
    const addLink = (arr: string[] | undefined, val: string, max?: number) => {
      const cur = arr ? [...arr] : []
      if (!cur.includes(val) && (!max || cur.length < max)) cur.push(val)
      return cur.length ? cur : undefined
    }

    for (const tId of visited) {
      const mappedId = idMap.get(tId)
      if (!mappedId) continue
      const target = myById.get(mappedId)
      if (!target) continue // ME_ID has no Relative entry (parents are inferred when role === 'parent', or via explicit parent_ids on children)

      for (const tp of theirGraph.parentsOf.get(tId) ?? []) {
        const mp = idMap.get(tp)
        if (mp && mp !== mappedId) target.parent_ids = addLink(target.parent_ids, mp, 2)
      }
      for (const tpt of theirGraph.partnersOf.get(tId) ?? []) {
        const mpt = idMap.get(tpt)
        if (mpt && mpt !== mappedId) target.partner_ids = addLink(target.partner_ids, mpt)
      }
      for (const tsb of theirGraph.siblingsOf.get(tId) ?? []) {
        const msb = idMap.get(tsb)
        if (msb && msb !== mappedId) target.sibling_ids = addLink(target.sibling_ids, msb)
      }
    }

    // If a newly added layer node is a parent of ME_ID, mark its role as 'parent' so buildFamilyGraph connects it to ME_ID!
    for (const tp of theirGraph.parentsOf.get([...idMap.entries()].find(([, m]) => m === ME_ID)?.[0] ?? '') ?? []) {
      const mp = idMap.get(tp)
      const parentNode = mp ? myById.get(mp) : undefined
      if (parentNode && layerMeta.has(parentNode.id)) parentNode.role = 'parent'
    }
  }

  return { items: combined, layerMeta, addedCountByLayer }
}

/** Copies a single virtual layer card into `myItems` cleanly, wiring links to any real cards already in `myItems`. */
export function adoptLayerNode(
  myItems: Relative[],
  virtualId: string,
  composedItems: Relative[],
  layerMeta: Map<string, LayerMeta>,
): { nextItems: Relative[]; newId: string } | null {
  const meta = layerMeta.get(virtualId)
  const vNode = composedItems.find((r) => r.id === virtualId)
  if (!meta || !vNode) return null

  const newId = crypto.randomUUID()
  const realIds = new Set<string>([ME_ID, ...myItems.map((r) => r.id)])
  const realParents = (vNode.parent_ids ?? []).filter((id) => realIds.has(id)).slice(0, 2)
  const realPartners = (vNode.partner_ids ?? []).filter((id) => realIds.has(id))
  const realSiblings = (vNode.sibling_ids ?? []).filter((id) => realIds.has(id))

  const adopted: Relative = {
    id: newId,
    role: vNode.role,
    label: vNode.label,
    name: vNode.name,
    years: vNode.years,
    note: vNode.note,
    person_ids: meta.sourceId === ME_ID ? [meta.ownerId] : [],
    ...(realParents.length ? { parent_ids: realParents } : {}),
    ...(realPartners.length ? { partner_ids: realPartners } : {}),
    ...(realSiblings.length ? { sibling_ids: realSiblings } : {}),
  }

  // Also attach to any real nodes in `myItems` that pointed to `virtualId` in `composedItems`
  const childrenOfVirtual = new Set(composedItems.filter((r) => realIds.has(r.id) && r.parent_ids?.includes(virtualId)).map((r) => r.id))
  const partnersOfVirtual = new Set(realPartners)
  const siblingsOfVirtual = new Set(realSiblings)

  const nextItems = myItems.map((r) => {
    let pIds = r.parent_ids ? [...r.parent_ids] : []
    let ptIds = r.partner_ids ? [...r.partner_ids] : []
    let sbIds = r.sibling_ids ? [...r.sibling_ids] : []
    let changed = false
    if (childrenOfVirtual.has(r.id) && !pIds.includes(newId) && pIds.length < 2) { pIds.push(newId); changed = true }
    if (partnersOfVirtual.has(r.id) && !ptIds.includes(newId)) { ptIds.push(newId); changed = true }
    if (siblingsOfVirtual.has(r.id) && !sbIds.includes(newId)) { sbIds.push(newId); changed = true }
    if (!changed) return r
    return {
      ...r,
      ...(pIds.length ? { parent_ids: pIds } : {}),
      ...(ptIds.length ? { partner_ids: ptIds } : {}),
      ...(sbIds.length ? { sibling_ids: sbIds } : {}),
    }
  })

  nextItems.push(adopted)
  return { nextItems, newId }
}
