import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, type Close, type Relative, type RelativeRole, type User } from './api.ts'
import { Form, Problem, useAction } from './parts.tsx'
import { Avatar } from './photo.tsx'
import { applyDictated, cancelDictated, DictateButton, intoEmpty, settleDictated, useSought } from './notes.tsx'
import { SaidBy } from './said.tsx'
import type { Text } from './text.ts'
import { downloadTreePng } from './treeExport.ts'
import { adoptLayerNode, composeTreeWithLayers, countNewInLayer, detectDefaultAnchor, type LayerAnchor, type SharedTreeLayer } from './treeLayers.ts'
import { CARD_H, CARD_W, computeTreeLayout, ME_ID, type TreeDirection } from './treeLayout.ts'
import { Confirm, useGuarded } from './ways.tsx'

type LifePerson = { name: string; note: string; stories: { id: string; title: string }[] }
type TreeViewMode = 'top-down' | 'bottom-up' | 'floors'
type SlotKind = 'parent' | 'partner' | 'sibling' | 'child'
type SharePerson = { id: string; name: string; open: boolean }
type ShareLink = { id: string; hide_notes: boolean; created_at: string; expires_at: string }

const FLOORS: { key: keyof Text['tree']['floors']; roles: RelativeRole[]; tone: string; includesMe?: boolean }[] = [
  { key: 'great_great_grandparent', roles: ['great_great_grandparent'], tone: 'pastel-lavender' },
  { key: 'great_grandparent', roles: ['great_grandparent'], tone: 'pastel-peach' },
  { key: 'grandparent', roles: ['grandparent', 'grand_uncle_aunt'], tone: 'pastel-cream' },
  { key: 'parents', roles: ['parent', 'aunt_uncle', 'in_law_parent'], tone: 'pastel-sky' },
  { key: 'mine', roles: ['spouse', 'sibling', 'cousin', 'in_law_peer'], tone: 'pastel-mint', includesMe: true },
  { key: 'child', roles: ['child', 'nephew_niece', 'in_law_child'], tone: 'pastel-lavender' },
  { key: 'grandchild', roles: ['grandchild', 'great_grandchild'], tone: 'pastel-peach' },
  { key: 'other', roles: ['other'], tone: 'pastel-cream' },
]

/** Gentle nature-inspired tree palette (no rainbow): warm amber for ancestors, fresh sage for your generation, calm sky for descendants. */
const genGroup = (g: number) => (g < 0 ? 'gen-anc' : g === 0 ? 'gen-now' : 'gen-desc')

const norm = (v: string) => v.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim()

function matchStories(rel: Relative, people: LifePerson[]): { id: string; title: string }[] {
  const words = norm(rel.name).split(' ').filter((w) => w.length >= 3)
  if (!words.length) return []
  const out = new Map<string, { id: string; title: string }>()
  for (const p of people) {
    const pn = norm(p.name)
    if (words.some((w) => pn.includes(w.slice(0, Math.max(3, w.length - 1))))) {
      for (const s of p.stories) out.set(s.id, s)
    }
  }
  return [...out.values()]
}

/** Computes a clean role automatically from the anchor person and chosen blood/spouse direction. */
function smartRole(anchorId: string, anchor: Relative | undefined, kind: SlotKind): RelativeRole {
  if (anchorId === ME_ID) {
    if (kind === 'parent') return 'parent'
    if (kind === 'partner') return 'spouse'
    if (kind === 'sibling') return 'sibling'
    return 'child'
  }
  const r = anchor?.role ?? 'other'
  if (kind === 'parent') {
    if (r === 'parent' || r === 'aunt_uncle') return 'grandparent'
    if (r === 'grandparent' || r === 'grand_uncle_aunt') return 'great_grandparent'
    if (r === 'great_grandparent') return 'great_great_grandparent'
    if (r === 'spouse') return 'in_law_parent'
    if (r === 'sibling') return 'parent'
    if (r === 'cousin') return 'aunt_uncle'
    if (r === 'nephew_niece') return 'sibling'
    if (r === 'grandchild') return 'child'
    if (r === 'great_grandchild') return 'grandchild'
    return 'other'
  }
  if (kind === 'partner') {
    if (r === 'parent') return 'parent'
    if (r === 'grandparent') return 'grandparent'
    if (r === 'great_grandparent') return 'great_grandparent'
    if (r === 'great_great_grandparent') return 'great_great_grandparent'
    if (r === 'aunt_uncle') return 'aunt_uncle'
    if (r === 'grand_uncle_aunt') return 'grand_uncle_aunt'
    if (r === 'in_law_parent') return 'in_law_parent'
    if (r === 'sibling' || r === 'cousin') return 'in_law_peer'
    if (r === 'child') return 'in_law_child'
    return 'other'
  }
  if (kind === 'sibling') {
    if (r === 'parent' || r === 'aunt_uncle') return 'aunt_uncle'
    if (r === 'grandparent' || r === 'grand_uncle_aunt') return 'grand_uncle_aunt'
    if (r === 'great_grandparent') return 'great_grandparent'
    if (r === 'sibling') return 'sibling'
    if (r === 'cousin') return 'cousin'
    if (r === 'spouse') return 'in_law_peer'
    if (r === 'child') return 'child'
    if (r === 'nephew_niece') return 'nephew_niece'
    if (r === 'grandchild') return 'grandchild'
    return 'other'
  }
  if (r === 'great_great_grandparent') return 'great_grandparent'
  if (r === 'great_grandparent') return 'grandparent'
  if (r === 'grandparent' || r === 'grand_uncle_aunt') return 'aunt_uncle'
  if (r === 'parent') return 'sibling'
  if (r === 'aunt_uncle') return 'cousin'
  if (r === 'in_law_parent') return 'in_law_peer'
  if (r === 'spouse') return 'child'
  if (r === 'sibling') return 'nephew_niece'
  if (r === 'child' || r === 'in_law_child') return 'grandchild'
  if (r === 'grandchild') return 'great_grandchild'
  return 'other'
}

const emptyDraft = (): Relative => ({
  id: crypto.randomUUID(),
  role: 'parent',
  label: '',
  name: '',
  years: '',
  note: '',
  person_ids: [],
  parent_ids: [],
  partner_ids: [],
  sibling_ids: [],
})

const MIN_ZOOM = 0.3
const MAX_ZOOM = 2.5
/** Smaller than this the names cannot be read, so the tree opens close to the person instead of whole. */
const READABLE_ZOOM = 0.6
const OPENING_ZOOM = 0.85
type Spot = { x: number; y: number }
const clampZoom = (z: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z))

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))]

function readSavedView(): TreeViewMode {
  try {
    const v = localStorage.getItem('vestigia.treeView')
    if (v === 'top-down' || v === 'bottom-up' || v === 'floors') return v
  } catch {}
  return 'top-down'
}

const formatShortDate = (iso: string) => {
  try { return new Intl.DateTimeFormat(document.documentElement.lang || 'ru', { dateStyle: 'medium' }).format(new Date(iso)) }
  catch { return iso.slice(0, 10) }
}

/** Interactive blood-and-spouse family tree with classic/living-tree direction toggle, family layers, PNG export, and sharing. */
export function FamilyTree({ t, user, readOnly = false, items: givenItems, ownerName, ownerAvatar, focusId, beside = readOnly ? undefined : 'tree:' }: { /** Whose tree it is, for the voices of its cards; see said.tsx. */ beside?: string; t: Text; user?: User; readOnly?: boolean; items?: Relative[]; ownerName?: string; ownerAvatar?: string | null; focusId?: string }) {
  const [items, setItems] = useState<Relative[]>(givenItems ?? [])
  const [loaded, setLoaded] = useState(Boolean(givenItems))
  const [people, setPeople] = useState<LifePerson[]>([])
  const [close, setClose] = useState<Close[]>([])
  const [sharing, setSharing] = useState<SharePerson[]>([])
  const [availableLayers, setAvailableLayers] = useState<SharedTreeLayer[]>([])
  const [enabledLayerIds, setEnabledLayerIds] = useState<string[]>([])
  const [customAnchors, setCustomAnchors] = useState<Record<string, LayerAnchor>>({})
  const [showAnchors, setShowAnchors] = useState(false)
  const [shareLinks, setShareLinks] = useState<ShareLink[]>([])
  const [freshLink, setFreshLink] = useState<{ url: string; expires_at: string } | null>(null)
  const [copiedFresh, setCopiedFresh] = useState(false)
  const [hideNotes, setHideNotes] = useState(true)
  const [view, setView] = useState<TreeViewMode>(readSavedView)
  const [zoom, setZoom] = useState(0.85)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [selected, setSelected] = useState<string | null>(focusId || null)
  const [addingMode, setAddingMode] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [slotKind, setSlotKind] = useState<SlotKind | null>(null)
  const [childOtherParent, setChildOtherParent] = useState<string>('')
  /** When adding a parent of an existing relative `childId`, we attach the new parent id to that child on save. */
  const [addingParentOf, setAddingParentOf] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [draft, setDraft] = useState<Relative>(emptyDraft)
  const canvasRef = useRef<HTMLDivElement>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0,
  })
  /** Fingers on the canvas now, and where two of them were when they began to spread. */
  const fingers = useRef(new Map<number, Spot>())
  const pinch = useRef<{ distance: number; world: Spot; zoom: number } | null>(null)
  const { busy, error, run } = useAction(t)
  const linkGuard = useGuarded(t)

  const pickView = (next: TreeViewMode) => {
    if (next === 'floors') setFullscreen(false)
    setView(next)
    try { localStorage.setItem('vestigia.treeView', next) } catch {}
  }

  const direction: TreeDirection = view === 'bottom-up' ? 'bottom-up' : 'top-down'
  const isBranch = view !== 'floors'

  const load = useCallback(async () => {
    if (readOnly) return
    const [tree, life, friends, sh, ly, lk] = await Promise.all([
      api<{ items: Relative[] }>('GET', '/me/tree'),
      api<{ people: LifePerson[] }>('GET', '/life').catch(() => ({ people: [] })),
      api<{ items: Close[] }>('GET', '/people').catch(() => ({ items: [] })),
      api<{ people: SharePerson[] }>('GET', '/me/tree/sharing').catch(() => ({ people: [] })),
      api<{ layers: SharedTreeLayer[] }>('GET', '/me/tree/layers').catch(() => ({ layers: [] })),
      api<{ items: ShareLink[] }>('GET', '/me/tree/links').catch(() => ({ items: [] })),
    ])
    setItems(tree.items)
    if (tree.items.length === 0 && !focusId) setSelected(ME_ID)
    setPeople(life.people)
    setClose(friends.items)
    setSharing(sh.people)
    setAvailableLayers(ly.layers)
    setShareLinks(lk.items)
    setLoaded(true)
  }, [readOnly])

  useEffect(() => { if (!readOnly) run(load) }, [load, readOnly])
  useEffect(() => { if (givenItems) setItems(givenItems) }, [givenItems])

  const myUserId = user?.id ?? ''

  // Resolve anchor per available layer (custom override or automatic detection)
  const resolvedAnchors = useMemo(() => {
    const out = new Map<string, LayerAnchor | null>()
    for (const layer of availableLayers) {
      out.set(layer.person.id, customAnchors[layer.person.id] ?? detectDefaultAnchor(items, myUserId, layer))
    }
    return out
  }, [availableLayers, customAnchors, items, myUserId])

  // Non-destructively overlay enabled close-person tree layers on top of `items`
  const composed = useMemo(() => {
    if (readOnly || !enabledLayerIds.length) {
      return { items, layerMeta: new Map(), addedCountByLayer: new Map() }
    }
    const active = enabledLayerIds
      .map((id) => {
        const layer = availableLayers.find((l) => l.person.id === id)
        const anchor = resolvedAnchors.get(id) ?? null
        return layer && anchor ? { layer, anchor } : null
      })
      .filter((x): x is { layer: SharedTreeLayer; anchor: LayerAnchor } => Boolean(x))
    return composeTreeWithLayers(items, myUserId, active)
  }, [readOnly, items, myUserId, enabledLayerIds, availableLayers, resolvedAnchors])

  const displayItems = composed.items
  const layerMeta = composed.layerMeta

  const layout = useMemo(() => computeTreeLayout(displayItems, direction), [displayItems, direction])
  const relById = useMemo(() => new Map(displayItems.map((r) => [r.id, r])), [displayItems])
  const canvasW = layout.width
  const canvasH = layout.height

  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const panRef = useRef(pan)
  panRef.current = pan
  const selectedRef = useRef(selected)
  selectedRef.current = selected

  const centerOnNode = useCallback((id: string, targetZoom?: number) => {
    const wrap = canvasRef.current
    const node = layoutRef.current.nodes.find((n) => n.id === id)
    if (!wrap || !node) return
    const z = targetZoom ?? zoomRef.current
    if (targetZoom !== undefined) setZoom(z)
    setPan({
      x: Math.round(wrap.clientWidth / 2 - (node.x + CARD_W / 2) * z),
      y: Math.round(wrap.clientHeight / 2 - (node.y + CARD_H / 2) * z),
    })
  }, [])

  const fitAll = useCallback(() => {
    const wrap = canvasRef.current
    if (!wrap || !wrap.clientWidth || !wrap.clientHeight || !canvasW || !canvasH) return
    const pad = 28
    const zx = (wrap.clientWidth - pad * 2) / canvasW
    const zy = (wrap.clientHeight - pad * 2) / canvasH
    const z = Math.max(MIN_ZOOM, Math.min(1, +Math.min(zx, zy).toFixed(2)))
    setZoom(z)
    setPan({
      x: Math.round((wrap.clientWidth - canvasW * z) / 2),
      y: Math.round((wrap.clientHeight - canvasH * z) / 2),
    })
  }, [canvasW, canvasH])

  /** The whole tree if its names can still be read; otherwise the chosen person, or oneself, with the nearest family. */
  const openView = useCallback(() => {
    const wrap = canvasRef.current
    if (!wrap || !wrap.clientWidth || !canvasW || !canvasH) return
    if (Math.min((wrap.clientWidth - 56) / canvasW, (wrap.clientHeight - 56) / canvasH) >= READABLE_ZOOM) return fitAll()
    const known = (id: string | null) => Boolean(id && layoutRef.current.nodes.some((n) => n.id === id))
    centerOnNode(known(selectedRef.current) ? selectedRef.current! : ME_ID, OPENING_ZOOM)
  }, [canvasW, canvasH, fitAll, centerOnNode])

  /** Changes the size so that the place `at`, counted from the corner of the canvas, stays where it is. */
  const zoomAt = useCallback((nextZoom: number, at?: Spot) => {
    const wrap = canvasRef.current
    const z = clampZoom(+nextZoom.toFixed(2))
    if (wrap) {
      const { x, y } = at ?? { x: wrap.clientWidth / 2, y: wrap.clientHeight / 2 }
      const k = z / zoomRef.current
      // Several turns of a wheel may come before the next drawing.
      panRef.current = { x: Math.round(x - (x - panRef.current.x) * k), y: Math.round(y - (y - panRef.current.y) * k) }
      setPan(panRef.current)
    }
    zoomRef.current = z
    setZoom(z)
  }, [])

  // Place the canvas ONLY when view/direction/fullscreen/item count changes (NEVER on zoom or pan!)
  useEffect(() => {
    if (!loaded || !isBranch) return
    const id = requestAnimationFrame(() => {
      if (focusId && (focusId === ME_ID || layoutRef.current.nodes.some((x) => x.id === focusId))) {
        setSelected(focusId)
        centerOnNode(focusId, 0.95)
      } else {
        openView()
      }
    })
    return () => cancelAnimationFrame(id)
  }, [loaded, isBranch, direction, fullscreen, focusId, displayItems.length, openView, centerOnNode])

  // Re-fit only when canvas width changes meaningfully (e.g. window resize or rotation)
  const lastWrapW = useRef(0)
  useEffect(() => {
    const wrap = canvasRef.current
    if (!loaded || !isBranch || !wrap || typeof ResizeObserver === 'undefined') return
    lastWrapW.current = wrap.clientWidth
    const ro = new ResizeObserver(() => {
      if (Math.abs(wrap.clientWidth - lastWrapW.current) > 20) {
        lastWrapW.current = wrap.clientWidth
        openView()
      }
    })
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [loaded, isBranch, openView])

  useEffect(() => {
    if (focusId) {
      setSelected(focusId)
      setAddingMode(false)
      setEditing(null)
    }
  }, [focusId])

  useEffect(() => {
    if (!fullscreen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFullscreen(false) }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [fullscreen])

  const placeOnCanvas = (clientX: number, clientY: number): Spot => {
    const box = canvasRef.current!.getBoundingClientRect()
    return { x: clientX - box.left - canvasRef.current!.clientLeft, y: clientY - box.top - canvasRef.current!.clientTop }
  }
  /** Where the first two fingers are: how far from each other, and the middle between them. */
  const twoFingers = () => {
    const [a, b] = [...fingers.current.values()] as [Spot, Spot]
    return { distance: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), middle: placeOnCanvas((a.x + b.x) / 2, (a.y + b.y) / 2) }
  }
  const beginPinch = () => {
    const { distance, middle } = twoFingers()
    const z = zoomRef.current
    pinch.current = { distance, zoom: z, world: { x: (middle.x - panRef.current.x) / z, y: (middle.y - panRef.current.y) / z } }
    dragRef.current.active = true
    dragRef.current.moved = true
    setDragging(true)
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    // The first finger begins anew, whatever happened to the ones before it.
    if (e.isPrimary) { fingers.current.clear(); pinch.current = null }
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.current.size >= 2) return beginPinch()
    dragRef.current = { active: true, moved: false, startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y }
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d.active || !fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const p = pinch.current
    if (p) {
      const { distance, middle } = twoFingers()
      const z = clampZoom(p.zoom * (distance / p.distance))
      zoomRef.current = z
      panRef.current = { x: middle.x - p.world.x * z, y: middle.y - p.world.y * z }
      setZoom(z)
      setPan(panRef.current)
      return
    }
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      d.moved = true
      setDragging(true)
      e.currentTarget.setPointerCapture?.(e.pointerId)
    }
    if (d.moved) setPan({ x: Math.round(d.origX + dx), y: Math.round(d.origY + dy) })
  }
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!fingers.current.delete(e.pointerId) || !d.active) return
    if (fingers.current.size >= 2) return beginPinch()
    if (pinch.current) {
      pinch.current = null
      // The finger that stays goes on moving the canvas.
      const [left] = [...fingers.current.values()]
      if (left) { dragRef.current = { active: true, moved: true, startX: left.x, startY: left.y, origX: panRef.current.x, origY: panRef.current.y }; return }
    }
    d.active = false
    if (d.moved) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
      // A tap that ends a movement must not choose a card.
      setTimeout(() => { if (!fingers.current.size) { dragRef.current.moved = false; setDragging(false) } }, 30)
    }
  }
  // React listens to the wheel without the right to stop it, and then the whole page would grow together with the canvas.
  useEffect(() => {
    const wrap = canvasRef.current
    if (!loaded || !isBranch || !wrap) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const box = wrap.getBoundingClientRect()
      zoomAt(zoomRef.current * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.005), { x: e.clientX - box.left - wrap.clientLeft, y: e.clientY - box.top - wrap.clientTop })
    }
    wrap.addEventListener('wheel', onWheel, { passive: false })
    return () => wrap.removeEventListener('wheel', onWheel)
  }, [loaded, isBranch, zoomAt])

  const selectPerson = (id: string, shouldCenter = false) => {
    setSelected(id)
    setAddingMode(false)
    setEditing(null)
    setSlotKind(null)
    setAddingParentOf(null)
    setRemoving(null)
    if (shouldCenter) centerOnNode(id)
  }

  const persist = (next: Relative[]) => run(async () => {
    const cleaned = next.map((r) => ({
      ...r,
      ...(r.parent_ids?.length ? { parent_ids: uniq(r.parent_ids) } : { parent_ids: undefined }),
      ...(r.partner_ids?.length ? { partner_ids: uniq(r.partner_ids) } : { partner_ids: undefined }),
      ...(r.sibling_ids?.length ? { sibling_ids: uniq(r.sibling_ids) } : { sibling_ids: undefined }),
    }))
    const saved = await api<{ items: Relative[] }>('PUT', '/me/tree', { items: cleaned })
    setItems(saved.items)
  })

  const saveDraft = () => run(async () => {
    const anchorId = selected ?? ME_ID
    let parentIds = draft.parent_ids ? [...draft.parent_ids] : []
    if (editing === 'new' && slotKind === 'child') {
      parentIds = childOtherParent ? [anchorId, childOtherParent] : [anchorId]
    }
    const clean: Relative = {
      id: draft.id,
      role: draft.role,
      label: draft.label.trim(),
      name: draft.name.trim(),
      years: draft.years.trim(),
      note: draft.note.trim(),
      person_ids: uniq(draft.person_ids).slice(0, 1),
      ...(parentIds.length ? { parent_ids: uniq(parentIds).filter((x) => x !== draft.id).slice(0, 2) } : {}),
      ...(draft.partner_ids?.length ? { partner_ids: uniq(draft.partner_ids).filter((x) => x !== draft.id) } : {}),
      ...(draft.sibling_ids?.length ? { sibling_ids: uniq(draft.sibling_ids).filter((x) => x !== draft.id) } : {}),
    }
    if (!clean.name) return

    const exists = items.some((x) => x.id === clean.id)
    let next = exists ? items.map((x) => (x.id === clean.id ? clean : x)) : [...items, clean]

    const myPartners = new Set(clean.partner_ids ?? [])
    const mySiblings = new Set(clean.sibling_ids ?? [])
    next = next.map((x) => {
      if (x.id === clean.id) return x
      let changed = false
      let pIds = x.parent_ids ? [...x.parent_ids] : []
      let ptIds = x.partner_ids ? [...x.partner_ids] : []
      let sbIds = x.sibling_ids ? [...x.sibling_ids] : []

      if (addingParentOf === x.id && !pIds.includes(clean.id) && pIds.length < 2) {
        pIds.push(clean.id)
        changed = true
      }
      if (myPartners.has(x.id) && !ptIds.includes(clean.id)) { ptIds.push(clean.id); changed = true }
      if (mySiblings.has(x.id) && !sbIds.includes(clean.id)) { sbIds.push(clean.id); changed = true }

      if (!changed) return x
      return {
        ...x,
        ...(pIds.length ? { parent_ids: uniq(pIds) } : { parent_ids: undefined }),
        ...(ptIds.length ? { partner_ids: uniq(ptIds) } : { partner_ids: undefined }),
        ...(sbIds.length ? { sibling_ids: uniq(sbIds) } : { sibling_ids: undefined }),
      }
    })

    if (addingParentOf && addingParentOf !== ME_ID) {
      const child = next.find((x) => x.id === addingParentOf)
      const cp = child?.parent_ids ?? []
      if (cp.length === 2) {
        const otherId = cp.find((id) => id !== clean.id)
        const other = next.find((x) => x.id === otherId)
        if (other && !(other.partner_ids?.length) && !(clean.partner_ids?.length)) {
          next = next.map((x) =>
            x.id === clean.id ? { ...x, partner_ids: [other.id] }
              : x.id === other.id ? { ...x, partner_ids: [clean.id] }
                : x,
          )
        }
      }
    }

    const saved = await api<{ items: Relative[] }>('PUT', '/me/tree', { items: next })
    settleDictated()
    setItems(saved.items)
    setSelected(clean.id)
    setAddingMode(false)
    setEditing(null)
    setSlotKind(null)
    setChildOtherParent('')
    setAddingParentOf(null)
    setDraft(emptyDraft())
  })

  const startEdit = (rel: Relative) => {
    setDraft({
      ...rel,
      person_ids: rel.person_ids.slice(0, 1),
      parent_ids: [...(rel.parent_ids ?? [])],
      partner_ids: [...(rel.partner_ids ?? [])],
      sibling_ids: [...(rel.sibling_ids ?? [])],
    })
    setAddingParentOf(null)
    setAddingMode(false)
    setSlotKind(null)
    setEditing(rel.id)
    setRemoving(null)
    setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 30)
  }

  // Words dictated for somebody in the tree and not saved lead back to the same form.
  const spot = `#/about/tree|tree.${editing === 'new' ? `new.${slotKind}.${selected}` : editing}`
  useSought('#/about/tree|tree', ([id, kind, anchor]) => {
    if (readOnly) return
    if (id === 'new') { if (anchor === ME_ID || relById.has(anchor!)) startQuickAdd(anchor!, kind as SlotKind); return }
    const rel = relById.get(id!)
    if (rel) { setSelected(rel.id); startEdit(rel) }
  }, loaded)

  /** The person has left without an answer. Only the dictated field of a card that is already there is saved. */
  const accept = (field: 'name' | 'years' | 'label' | 'note', most: number) => async (words?: string) => {
    const now = (await api<{ items: Relative[] }>('GET', '/me/tree')).items
    if (!now.some((x) => x.id === draft.id)) throw new Error('There is no such card')
    const text = (words ?? draft[field]).trim().slice(0, most)
    setItems((await api<{ items: Relative[] }>('PUT', '/me/tree', { items: now.map((x) => (x.id === draft.id ? { ...x, [field]: intoEmpty(x[field], text) } : x)) })).items)
  }
  const startQuickAdd = (anchorId: string, kind: SlotKind) => {
    const anchor = anchorId === ME_ID ? undefined : relById.get(anchorId)
    const role = smartRole(anchorId, anchor, kind)
    const base = { ...emptyDraft(), role }
    setSelected(anchorId)
    setAddingParentOf(null)
    setSlotKind(kind)
    setAddingMode(false)

    if (kind === 'parent') {
      if (anchorId !== ME_ID) setAddingParentOf(anchorId)
    } else if (kind === 'partner') {
      base.partner_ids = [anchorId]
    } else if (kind === 'sibling') {
      const existingParents = layout.graph.parentsOf.get(anchorId) ?? []
      if (existingParents.length) base.parent_ids = existingParents.slice(0, 2)
      else base.sibling_ids = [anchorId]
    } else if (kind === 'child') {
      const spouses = (layout.graph.partnersOf.get(anchorId) ?? []).filter((pid) => !layerMeta.has(pid))
      const defaultSpouse = spouses[0] ?? ''
      setChildOtherParent(defaultSpouse)
      base.parent_ids = defaultSpouse ? [anchorId, defaultSpouse] : [anchorId]
    }

    setDraft(base)
    setEditing('new')
    setRemoving(null)
    setFullscreen(false)
    setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 30)
  }

  const remove = (id: string) => run(async () => {
    const remaining = items
      .filter((x) => x.id !== id)
      .map((x) => ({
        ...x,
        parent_ids: x.parent_ids?.filter((p) => p !== id),
        partner_ids: x.partner_ids?.filter((p) => p !== id),
        sibling_ids: x.sibling_ids?.filter((p) => p !== id),
      }))
    await persist(remaining)
    if (selected === id) setSelected(ME_ID)
    if (editing === id) { setEditing(null); setSlotKind(null); setDraft(emptyDraft()) }
    setAddingMode(false)
    setRemoving(null)
  })

  const adoptFromLayer = (virtualId: string) => run(async () => {
    const adopted = adoptLayerNode(items, virtualId, displayItems, layerMeta)
    if (!adopted) return
    const saved = await api<{ items: Relative[] }>('PUT', '/me/tree', { items: adopted.nextItems })
    setItems(saved.items)
    setSelected(adopted.newId)
  })

  const toggleSharePerson = (person: SharePerson) => run(async () => {
    const reply = await api<{ people: SharePerson[] }>(person.open ? 'DELETE' : 'PUT', `/me/tree/sharing/${person.id}`)
    setSharing(reply.people)
  })

  const toggleLayer = (personId: string) => {
    setEnabledLayerIds((cur) => {
      const turningOn = !cur.includes(personId)
      if (turningOn && !resolvedAnchors.get(personId)) {
        const layer = availableLayers.find((l) => l.person.id === personId)
        if (layer) {
          setCustomAnchors((prev) => ({ ...prev, [personId]: { myId: ME_ID, theirId: ME_ID } }))
          setShowAnchors(true)
        }
      }
      return turningOn ? [...cur, personId] : cur.filter((id) => id !== personId)
    })
  }

  const createTempLink = (days: 7 | 30) => linkGuard.run(async () => {
    const reply = await api<{ id: string; token: string; hide_notes: boolean; created_at: string; expires_at: string }>('POST', '/me/tree/links', { days, hide_notes: hideNotes })
    const url = `${location.origin}${location.pathname}#/tree/${reply.token}`
    setFreshLink({ url, expires_at: reply.expires_at })
    setCopiedFresh(false)
    setShareLinks((cur) => [{ id: reply.id, hide_notes: reply.hide_notes, created_at: reply.created_at, expires_at: reply.expires_at }, ...cur])
  })

  const revokeTempLink = (id: string) => run(async () => {
    await api('DELETE', `/me/tree/links/${id}`)
    setShareLinks((cur) => cur.filter((l) => l.id !== id))
  })

  const copyFreshLink = async () => {
    if (!freshLink) return
    try { await navigator.clipboard.writeText(freshLink.url); setCopiedFresh(true) } catch {}
  }

  if (!loaded) return <Problem>{error}</Problem>

  const meName = ownerName || user?.display_name || t.tree.thisIsYou
  const nameOf = (id: string) => (id === ME_ID ? meName : relById.get(id)?.name ?? '')
  const roleOf = (id: string) => {
    if (id === ME_ID) return readOnly ? (ownerName ?? '') : t.tree.thisIsYou
    const r = relById.get(id)
    return r ? (r.label || t.tree.roles[r.role]) : ''
  }
  const yearsOf = (id: string) => (id === ME_ID ? '' : relById.get(id)?.years ?? '')
  const avatarOf = (id: string) => {
    if (id === ME_ID) return ownerAvatar ?? null
    const rel = relById.get(id)
    if (!rel) return null
    const c = close.find((x) => rel.person_ids.includes(x.id) && x.avatar)
    return c ? `/api/v1/people/${c.id}/about/photos/${c.avatar}` : null
  }
  const closeOf = (rel: Relative): Close | null => (readOnly ? null : close.find((c) => rel.person_ids.includes(c.id)) ?? null)

  const selectedId = selected && (selected === ME_ID || relById.has(selected)) ? selected : null
  const selectedIsMe = selectedId === ME_ID
  const selectedLayer = selectedId ? layerMeta.get(selectedId) ?? null : null
  const current = selectedId && !selectedIsMe ? relById.get(selectedId) ?? null : null
  const currentStories = current && !readOnly && !selectedLayer ? matchStories(current, people) : []
  const currentClose = current && !selectedLayer ? close.filter((c) => current.person_ids.includes(c.id)) : []

  const focusSet = new Set<string>()
  if (selectedId) {
    focusSet.add(selectedId)
    for (const id of layout.graph.parentsOf.get(selectedId) ?? []) focusSet.add(id)
    for (const id of layout.graph.partnersOf.get(selectedId) ?? []) focusSet.add(id)
    for (const id of layout.graph.siblingsOf.get(selectedId) ?? []) focusSet.add(id)
    for (const id of layout.graph.childrenOf.get(selectedId) ?? []) focusSet.add(id)
  }

  const activeFloors = FLOORS.filter((f) => f.includesMe || displayItems.some((r) => f.roles.includes(r.role)))

  const handleDownloadPng = () => run(async () => {
    await downloadTreePng({
      layout,
      title: `${t.tree.title} · ${meName}`,
      footer: t.tree.publicJoin,
      nameOf,
      roleOf,
      yearsOf,
      photoOf: avatarOf,
      layerLabelOf: (id) => {
        const m = layerMeta.get(id)
        return m ? `${t.tree.layerFrom} ${m.ownerName}` : null
      },
    })
  })

  const renderInVestigiaPill = (rel: Relative) => {
    const linkedClose = closeOf(rel)
    if (linkedClose) {
      return (
        <a
          className="rel-pill in-app-link"
          href={`#/person/${linkedClose.id}`}
          onClick={(e) => e.stopPropagation()}
        >
          {t.tree.inVestigia} »
        </a>
      )
    }
    if (readOnly && rel.person_ids.length > 0) {
      return <span className="rel-pill in-app">{t.tree.inVestigia}</span>
    }
    return null
  }

  const renderFamilyCompass = (anchorId: string) => {
    const parents = layout.graph.parentsOf.get(anchorId) ?? []
    const children = layout.graph.childrenOf.get(anchorId) ?? []
    const siblings = layout.graph.siblingsOf.get(anchorId) ?? []
    const spouses = layout.graph.partnersOf.get(anchorId) ?? []
    const parentsFull = parents.length >= 2
    const topIsChild = direction === 'bottom-up'
    const isLayerNode = layerMeta.has(anchorId)
    const layerInfo = layerMeta.get(anchorId) ?? null

    const renderCenterCard = (isAdd: boolean) => (
      <div className="slot-center">
        <button
          type="button"
          className="slot-close-btn"
          aria-label={t.tree.close}
          title={t.tree.close}
          onClick={() => { setSelected(null); setAddingMode(false); setEditing(null); setSlotKind(null); setRemoving(null) }}
        >
          ×
        </button>
        <div className="slot-center-head">
          <Avatar name={nameOf(anchorId)} src={avatarOf(anchorId)} size="md" />
          <div className="slot-center-info">
            <div className="slot-center-badges">
              <span className="slot-who-pill">{roleOf(anchorId)}</span><SaidBy t={t} beside={beside} field={`${anchorId}.label`} />
              {current?.years && <span className="slot-years-pill">{current.years}</span>}<SaidBy t={t} beside={beside} field={`${anchorId}.years`} />
              {layerInfo && <span className="slot-years-pill">{t.tree.layerFrom} {layerInfo.ownerName}</span>}
            </div>
            <h3 className="slot-center-name">{nameOf(anchorId)} <SaidBy t={t} beside={beside} field={`${anchorId}.name`} /></h3>
          </div>
        </div>
        {current?.note && <p className="slot-center-note">{current.note} <SaidBy t={t} beside={beside} field={`${anchorId}.note`} /></p>}
        {isLayerNode && !readOnly && (
          <div className="slot-center-actions">
            <p className="slot-center-note" style={{ fontSize: '0.88rem' }}>{t.tree.layerNote}</p>
            <button type="button" className="speak-go" disabled={busy} onClick={() => adoptFromLayer(anchorId)}>
              {t.tree.adoptBtn}
            </button>
          </div>
        )}
        {!readOnly && !isLayerNode && (
          isAdd ? (
            <button type="button" className="quiet small-btn slot-back-btn" onClick={() => setAddingMode(false)}>{t.tree.slotChangeDir}</button>
          ) : (
            <div className="slot-center-actions">
              <button type="button" className="speak-go" onClick={() => setAddingMode(true)}>
                {t.tree.addRelativeBtn}
              </button>
              {current && (
                removing === current.id ? (
                  <div className="confirm-inline slot-confirm">
                    <p><b>{t.tree.removeConfirm}</b></p>
                    <p className="row">
                      <button type="button" className="danger small-btn" disabled={busy} onClick={() => remove(current.id)}>{t.tree.removeFinal}</button>
                      <button type="button" className="quiet small-btn" onClick={() => setRemoving(null)}>{t.confirm.cancel}</button>
                    </p>
                  </div>
                ) : (
                  <div className="slot-center-links">
                    <button type="button" className="slot-edit-btn" onClick={() => startEdit(current)}>{t.assistant.fix}</button>
                    <button type="button" className="slot-drop-btn" onClick={() => setRemoving(current.id)}>{t.assistant.drop}</button>
                  </div>
                )
              )}
            </div>
          )
        )}
      </div>
    )

    if (addingMode && !readOnly && !isLayerNode) {
      const topKind: SlotKind = topIsChild ? 'child' : 'parent'
      const bottomKind: SlotKind = topIsChild ? 'parent' : 'child'
      const meta = (kind: SlotKind) => {
        if (kind === 'parent') return { title: t.tree.slotParent, hint: parentsFull ? t.tree.slotParentFull : t.tree.slotParentHint, disabled: parentsFull }
        if (kind === 'child') return { title: t.tree.slotChild, hint: t.tree.slotChildHint, disabled: false }
        if (kind === 'sibling') return { title: t.tree.slotSibling, hint: t.tree.slotSiblingHint, disabled: false }
        return { title: t.tree.slotPartner, hint: t.tree.slotPartnerHint, disabled: false }
      }
      const top = meta(topKind)
      const bottom = meta(bottomKind)
      const left = meta('sibling')
      const right = meta('partner')
      return (
        <>
          <p className="hint after" style={{ marginBottom: '0.45rem', textAlign: 'center' }}>{t.tree.slotPrompt}</p>
          <div className="slot-cross">
            <button type="button" className="slot-btn slot-top" disabled={top.disabled} onClick={() => startQuickAdd(anchorId, topKind)}>
              <span>{top.title}</span><small>{top.hint}</small>
            </button>
            <button type="button" className="slot-btn slot-left" onClick={() => startQuickAdd(anchorId, 'sibling')}>
              <span>{left.title}</span><small>{left.hint}</small>
            </button>
            {renderCenterCard(true)}
            <button type="button" className="slot-btn slot-right" onClick={() => startQuickAdd(anchorId, 'partner')}>
              <span>{right.title}</span><small>{right.hint}</small>
            </button>
            <button type="button" className="slot-btn slot-bottom" disabled={bottom.disabled} onClick={() => startQuickAdd(anchorId, bottomKind)}>
              <span>{bottom.title}</span><small>{bottom.hint}</small>
            </button>
          </div>
        </>
      )
    }

    const renderZone = (area: string, tone: string, title: string, ids: string[]) => (
      <div className={`compass-zone pastel ${tone} ${area}`}>
        <span className="compass-zone-title">{title}</span>
        {ids.length > 0 ? (
          <div className="compass-zone-cards">
            {ids.map((id) => (
              <button key={id} type="button" className="compass-rel-btn" onClick={() => selectPerson(id, isBranch)}>
                <span className="compass-rel-name">{nameOf(id)}</span>
                <small className="compass-rel-who">{roleOf(id)}</small>
              </button>
            ))}
          </div>
        ) : (
          <span className="compass-zone-empty">{t.tree.noneYet}</span>
        )}
      </div>
    )

    return (
      <div className="slot-cross">
        {renderZone('slot-top', topIsChild ? 'pastel-sky' : 'pastel-cream', topIsChild ? t.tree.relChildren : t.tree.relParents, topIsChild ? children : parents)}
        {renderZone('slot-left', 'pastel-mint', t.tree.relSiblings, siblings)}
        {renderCenterCard(false)}
        {renderZone('slot-right', 'pastel-peach', t.tree.relPartners, spouses)}
        {renderZone('slot-bottom', topIsChild ? 'pastel-cream' : 'pastel-sky', topIsChild ? t.tree.relParents : t.tree.relChildren, topIsChild ? parents : children)}
      </div>
    )
  }

  const fullscreenButton = <button type="button" className="tree-ctrl-btn" onClick={() => setFullscreen((v) => !v)}>{fullscreen ? t.tree.exitFullscreen : t.tree.fullscreen}</button>
  const anchorSpouses = selectedId ? (layout.graph.partnersOf.get(selectedId) ?? []).filter((pid) => !layerMeta.has(pid)) : []

  return (
    <div className="page-blocks">
      <section className={`page-block tree-shell${fullscreen ? ' tree-fullscreen' : ''}`}>
        {items.length === 0 && !readOnly && <p className="hint after" style={{ marginBottom: '0.9rem' }}>{t.tree.empty}</p>}

        {/* View & direction switcher */}
        <div className="tree-toolbar">
          <div className="tree-views" role="tablist" aria-label={t.tree.title}>
            <button type="button" role="tab" aria-selected={view === 'top-down'} className={`about-tab${view === 'top-down' ? ' active' : ''}`} onClick={() => pickView('top-down')}>
              {t.tree.viewTopDown}
            </button>
            <button type="button" role="tab" aria-selected={view === 'bottom-up'} className={`about-tab${view === 'bottom-up' ? ' active' : ''}`} onClick={() => pickView('bottom-up')}>
              {t.tree.viewBottomUp}
            </button>
            <button type="button" role="tab" aria-selected={view === 'floors'} className={`about-tab${view === 'floors' ? ' active' : ''}`} onClick={() => pickView('floors')}>
              {t.tree.viewFloors}
            </button>
          </div>
          {isBranch && <span className="hint after tree-drag-tip">{t.tree.scrollHint}</span>}
        </div>

        {/* Toggleable Family Layers bar (only shown when close people have shared their trees with you) */}
        {!readOnly && availableLayers.length > 0 && (
          <>
            <div className="tree-layers-bar">
              <span className="tree-layers-title">{t.tree.layersTitle}:</span>
              <span className="tree-layer-pill is-mine">{t.tree.myLayer}</span>
              {availableLayers.map((layer) => {
                const active = enabledLayerIds.includes(layer.person.id)
                const anchor = resolvedAnchors.get(layer.person.id) ?? null
                const delta = countNewInLayer(items, myUserId, layer, anchor)
                return (
                  <button
                    key={layer.person.id}
                    type="button"
                    aria-pressed={active}
                    className={`tree-layer-pill${active ? ' active' : ''}`}
                    onClick={() => toggleLayer(layer.person.id)}
                  >
                    {active ? '✓ ' : '+ '}
                    {layer.person.name}
                    {delta > 0 ? ` (+${delta})` : ''}
                  </button>
                )
              })}
              {enabledLayerIds.length > 0 && (
                <button type="button" className="link" onClick={() => setShowAnchors((v) => !v)}>
                  {t.tree.layerAnchorBtn}
                </button>
              )}
            </div>

            {showAnchors && enabledLayerIds.length > 0 && (
              <div className="tree-anchor-panel">
                {enabledLayerIds.map((pid) => {
                  const layer = availableLayers.find((l) => l.person.id === pid)
                  if (!layer) return null
                  const anchor = resolvedAnchors.get(pid) ?? { myId: ME_ID, theirId: ME_ID }
                  return (
                    <div key={pid} className="tree-anchor-row">
                      <b>{layer.person.name}:</b>
                      <label>
                        {t.tree.layerMine}
                        <select
                          value={anchor.myId}
                          onChange={(e) => setCustomAnchors((prev) => ({ ...prev, [pid]: { ...anchor, myId: e.target.value } }))}
                        >
                          <option value={ME_ID}>{meName} ({t.tree.thisIsYou})</option>
                          {items.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </select>
                      </label>
                      <span>=</span>
                      <label>
                        {t.tree.layerTheirs}
                        <select
                          value={anchor.theirId}
                          onChange={(e) => setCustomAnchors((prev) => ({ ...prev, [pid]: { ...anchor, theirId: e.target.value } }))}
                        >
                          <option value={ME_ID}>{layer.person.name}</option>
                          {layer.items.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </select>
                      </label>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {/* 2-row centered controls above the canvas */}
        {isBranch && (
          <>
            <div className="tree-canvas-controls">
              <div className="tree-ctrl-row">
                <button type="button" className="tree-ctrl-btn" aria-label={t.tree.zoomOut} disabled={zoom <= MIN_ZOOM + 0.01} onClick={() => zoomAt(zoom - 0.18)}>−</button>
                <button type="button" className="tree-ctrl-btn tree-ctrl-pct" onClick={fitAll}>{Math.round(zoom * 100)}%</button>
                <button type="button" className="tree-ctrl-btn" aria-label={t.tree.zoomIn} disabled={zoom >= MAX_ZOOM - 0.01} onClick={() => zoomAt(zoom + 0.18)}>+</button>
                {fullscreen && fullscreenButton}
              </div>
              <div className="tree-ctrl-row">
                <button type="button" className="tree-ctrl-btn" onClick={fitAll}>{t.tree.fitAll}</button>
                <button type="button" className="tree-ctrl-btn" onClick={() => { selectPerson(ME_ID); centerOnNode(ME_ID, 0.95) }}>{t.tree.centerMe}</button>
                {!fullscreen && <button type="button" className="tree-ctrl-btn" onClick={handleDownloadPng}>{t.tree.downloadPng}</button>}
                {!fullscreen && fullscreenButton}
              </div>
            </div>

            <div
              ref={canvasRef}
              className={`tree-canvas-wrap${dragging ? ' is-dragging' : ''}`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onClick={(e) => {
                if (dragRef.current.moved) return
                if ((e.target as HTMLElement).closest('.rel-card')) return
                setSelected(null)
                setAddingMode(false)
                setEditing(null)
                setSlotKind(null)
                setRemoving(null)
              }}
            >
              <div className="tree-canvas" style={{ width: canvasW, height: canvasH, transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
                {/* Subtle horizontal divider lines separating generations */}
                {layout.rows.slice(1).map((row) => (
                  <div
                    key={row.gen}
                    className="tree-row-divider"
                    style={{ top: row.y - 36, left: -4000, width: canvasW + 8000 }}
                    aria-hidden="true"
                  />
                ))}

                <svg className="tree-svg" width={canvasW} height={canvasH} viewBox={`0 0 ${canvasW} ${canvasH}`} aria-hidden="true">
                  <g>
                    {layout.siblingEdges.map((e) => {
                      const hi = Boolean(selectedId && e.members.includes(selectedId))
                      return <path key={e.key} d={e.d} className={`tree-line tree-line-sib${hi ? ' is-focus' : ''}`} />
                    })}
                    {layout.familyEdges.map((e) => {
                      const hi = Boolean(selectedId && (e.parents.includes(selectedId) || e.children.includes(selectedId)))
                      return (
                        <g key={e.key} className={`tree-branch${hi ? ' is-focus' : ''}`}>
                          {e.paths.map((d, i) => <path key={i} d={d} className={`tree-line${hi ? ' is-focus' : ''}`} />)}
                        </g>
                      )
                    })}
                    {layout.partnerEdges.map((e) => {
                      const hi = Boolean(selectedId && (e.a === selectedId || e.b === selectedId))
                      const mx = (e.x1 + e.x2) / 2
                      const my = (e.y1 + e.y2) / 2
                      return (
                        <g key={e.key}>
                          <line x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} className={`tree-line tree-line-partner${hi ? ' is-focus' : ''}`} />
                          <circle cx={mx} cy={my} r={5.5} className={`tree-partner-dot${hi ? ' is-focus' : ''}`} />
                        </g>
                      )
                    })}
                  </g>
                </svg>

                {/* Uniform archival cards positioned on the canvas */}
                {layout.nodes.map((node) => {
                  const av = avatarOf(node.id)
                  const isSelected = selectedId === node.id
                  const dimmed = Boolean(selectedId && !focusSet.has(node.id))
                  const lMeta = layerMeta.get(node.id) ?? null
                  const pickNode = (id: string) => {
                    if (dragRef.current.moved) return
                    if (selectedId === id) {
                      setSelected(null)
                      setAddingMode(false)
                      setEditing(null)
                      setSlotKind(null)
                      setRemoving(null)
                    } else {
                      selectPerson(id)
                    }
                  }
                  const onCardKey = (e: React.KeyboardEvent, id: string) => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickNode(id) }
                  }
                  if (node.isMe) {
                    return (
                      <div
                        key={node.id}
                        role="button"
                        tabIndex={0}
                        className={`rel-card tree-node is-me${isSelected ? ' selected' : ''}${dimmed ? ' is-dim' : ''}`}
                        style={{ left: node.x, top: node.y, width: CARD_W, height: CARD_H }}
                        onClick={() => pickNode(ME_ID)}
                        onKeyDown={(e) => onCardKey(e, ME_ID)}
                      >
                        <div className="rel-card-head">
                          <Avatar name={meName} src={av} size="sm" />
                          <div className="rel-card-meta">
                            <span className="rel-role-badge is-me">{readOnly ? ownerName : t.tree.thisIsYou}</span>
                            <span className="rel-name">{meName}</span>
                          </div>
                        </div>
                      </div>
                    )
                  }
                  const rel = node.rel!
                  const linked = !readOnly && !lMeta ? matchStories(rel, people) : []
                  const roleText = rel.label || t.tree.roles[rel.role]
                  const vestigiaPill = renderInVestigiaPill(rel)
                  return (
                    <div
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      className={`rel-card tree-node ${lMeta ? 'is-layer' : genGroup(node.gen)}${isSelected ? ' selected' : ''}${dimmed ? ' is-dim' : ''}`}
                      style={{ left: node.x, top: node.y, width: CARD_W, height: CARD_H }}
                      onClick={() => pickNode(rel.id)}
                      onKeyDown={(e) => onCardKey(e, rel.id)}
                    >
                      <div className="rel-card-head">
                        <Avatar name={rel.name} src={av} size="sm" />
                        <div className="rel-card-meta">
                          <span className="rel-role-badge">{roleText}</span>
                          <span className="rel-name">{rel.name}</span>
                          {rel.years && <span className="rel-years">{rel.years}</span>}
                        </div>
                      </div>
                      {(vestigiaPill || linked.length > 0 || lMeta) && (
                        <div className="rel-pills">
                          {lMeta && <span className="rel-pill layer-tag">{t.tree.layerFrom} {lMeta.ownerName}</span>}
                          {vestigiaPill}
                          {linked.length > 0 && <span className="rel-pill stories">{t.tree.storiesAbout} {linked.length}</span>}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              {/* The canvas is as tall as the screen, so what is under it has to be announced. */}
              {selectedId && (
                <button
                  type="button"
                  className="tree-go-detail"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => { e.stopPropagation(); detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
                >
                  <span>{nameOf(selectedId)}: {t.tree.goDetail}</span> <span aria-hidden="true">↓</span>
                </button>
              )}
            </div>
          </>
        )}

        {/* Classic vertical generation floors view */}
        {view === 'floors' && (
          <div className="gen-stack">
            {activeFloors.map((floor, idx) => {
              const members = displayItems.filter((r) => floor.roles.includes(r.role))
              const [floorTitle, floorSub] = t.tree.floors[floor.key]
              return (
                <div key={floor.key}>
                  {idx > 0 && <div className="gen-connector" aria-hidden="true" />}
                  <div className={`gen-floor pastel ${floor.tone}`}>
                    <div className="gen-label"><span>{floorTitle}</span><span>{floorSub}</span></div>
                    <div className="gen-cards">
                      {floor.includesMe && (
                        <div
                          role="button"
                          tabIndex={0}
                          className={`rel-card is-me${selectedId === ME_ID ? ' selected' : ''}`}
                          onClick={() => selectPerson(ME_ID)}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectPerson(ME_ID) } }}
                        >
                          <div className="rel-card-head">
                            {ownerAvatar && <Avatar name={meName} src={ownerAvatar} size="sm" />}
                            <div>
                              <span className="rel-role">{readOnly ? ownerName : t.tree.thisIsYou}</span>
                              <span className="rel-name">{meName}</span>
                            </div>
                          </div>
                        </div>
                      )}
                      {members.map((rel) => {
                        const lMeta = layerMeta.get(rel.id) ?? null
                        const linked = !readOnly && !lMeta ? matchStories(rel, people) : []
                        const av = avatarOf(rel.id)
                        const roleText = rel.label || t.tree.roles[rel.role]
                        const vestigiaPill = renderInVestigiaPill(rel)
                        return (
                          <div
                            key={rel.id}
                            role="button"
                            tabIndex={0}
                            className={`rel-card${lMeta ? ' is-layer' : ''}${selectedId === rel.id ? ' selected' : ''}`}
                            onClick={() => selectPerson(rel.id)}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectPerson(rel.id) } }}
                          >
                            <div className="rel-card-head">
                              {av && <Avatar name={rel.name} src={av} size="sm" />}
                              <div>
                                <span className="rel-role">{roleText}</span>
                                <span className="rel-name">{rel.name}</span>
                                {rel.years && <span className="rel-years">{rel.years}</span>}
                              </div>
                            </div>
                            {(vestigiaPill || linked.length > 0 || lMeta) && (
                              <div className="rel-pills">
                                {lMeta && <span className="rel-pill layer-tag">{t.tree.layerFrom} {lMeta.ownerName}</span>}
                                {vestigiaPill}
                                {linked.length > 0 && <span className="rel-pill stories">{t.tree.storiesAbout} {linked.length}</span>}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Single unified family compass & clean 4-field add/edit panel */}
        {selectedId && (selectedIsMe || current) && (
          <div ref={detailRef} className="rel-detail">
            {editing ? (
              <div className="slot-form-box">
                <div className="slot-banner">
                  <b>
                    {editing === 'new' && slotKind
                      ? `${t.tree.addingHeading[slotKind]} ${nameOf(selectedId)}`
                      : t.tree.editTitle}
                  </b>
                  <button type="button" className="link" onClick={() => { cancelDictated(); setEditing(null); setSlotKind(null); setAddingParentOf(null); setAddingMode(editing === 'new') }}>
                    {t.tree.slotChangeDir}
                  </button>
                </div>

                <Form onSubmit={saveDraft}>
                  {editing === 'new' && slotKind === 'child' && anchorSpouses.length > 0 && (
                    <fieldset className="linked-close" style={{ marginTop: 0, marginBottom: '0.85rem' }}>
                      <legend>{t.tree.otherParentTitle}</legend>
                      <ul className="list">
                        {anchorSpouses.map((spId) => (
                          <li key={spId}>
                            <label className="tick">
                              <input
                                type="radio"
                                name="other-parent"
                                checked={childOtherParent === spId}
                                onChange={() => setChildOtherParent(spId)}
                              />
                              <span><b>{nameOf(spId)}</b></span>
                            </label>
                          </li>
                        ))}
                        <li>
                          <label className="tick">
                            <input
                              type="radio"
                              name="other-parent"
                              checked={childOtherParent === ''}
                              onChange={() => setChildOtherParent('')}
                            />
                            <span>{t.tree.otherParentNone}</span>
                          </label>
                        </li>
                      </ul>
                    </fieldset>
                  )}

                  <label>{t.tree.nameField}<input required maxLength={120} value={draft.name} placeholder={t.tree.namePlaceholder} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
                  <div className="dictate-row">
                    <DictateButton t={t} place={`${spot}.name`} home={`tree::${draft.id}.name`} compact hasText={Boolean(draft.name.trim())} disabled={busy} onText={(w, m) => setDraft((cur) => ({ ...cur, name: applyDictated(cur.name, w, m).slice(0, 120) }))} />
                    {!draft.name.trim() && (
                      <button type="button" className="quiet" onClick={() => setDraft((cur) => ({ ...cur, name: t.tree.unknownNameVal }))}>
                        {t.tree.unknownNameBtn}
                      </button>
                    )}
                  </div>

                  <label>{t.tree.yearsField}<input maxLength={60} value={draft.years} placeholder={t.tree.yearsPlaceholder} onChange={(e) => setDraft({ ...draft, years: e.target.value })} /></label>
                  <DictateButton t={t} place={`${spot}.years`} home={`tree::${draft.id}.years`} accept={accept('years', 60)} compact hasText={Boolean(draft.years.trim())} disabled={busy} onText={(w, m) => setDraft((cur) => ({ ...cur, years: applyDictated(cur.years, w, m).slice(0, 60) }))} />

                  <label>{t.tree.roleLabel}<input maxLength={60} value={draft.label} placeholder={t.tree.roleLabelPlaceholder} onChange={(e) => setDraft({ ...draft, label: e.target.value })} /></label>
                  <DictateButton t={t} place={`${spot}.label`} home={`tree::${draft.id}.label`} accept={accept('label', 60)} compact hasText={Boolean(draft.label.trim())} disabled={busy} onText={(w, m) => setDraft((cur) => ({ ...cur, label: applyDictated(cur.label, w, m).slice(0, 60) }))} />

                  <label>{t.tree.noteField}<textarea maxLength={500} rows={2} value={draft.note} placeholder={t.tree.notePlaceholder} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></label>
                  <DictateButton t={t} place={`${spot}.note`} home={`tree::${draft.id}.note`} accept={accept('note', 500)} able={user?.features.understood} hasText={Boolean(draft.note.trim())} disabled={busy} onText={(w, m) => setDraft((cur) => ({ ...cur, note: applyDictated(cur.note, w, m).slice(0, 500) }))} />

                  {close.length > 0 && (
                    <fieldset className="linked-close">
                      <legend>{t.tree.linkClose}</legend>
                      <p className="hint after">{t.tree.linkLead}</p>
                      <ul className="list">
                        <li>
                          <label className="tick">
                            <input
                              type="radio"
                              name="vestigia-person"
                              checked={draft.person_ids.length === 0}
                              onChange={() => setDraft({ ...draft, person_ids: [] })}
                            />
                            <span>{t.tree.linkNone}</span>
                          </label>
                        </li>
                        {close.map((c) => (
                          <li key={c.id}>
                            <label className="tick">
                              <input
                                type="radio"
                                name="vestigia-person"
                                checked={draft.person_ids[0] === c.id}
                                onChange={() => setDraft({ ...draft, person_ids: [c.id] })}
                              />
                              <span><b>{c.name}</b>{c.note && <small>{c.note}</small>}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                      <p className="hint after">{t.tree.linkHint}</p>
                    </fieldset>
                  )}

                  <Problem>{error}</Problem>
                  <p className="row" style={{ marginBottom: 0 }}>
                    <button className="main" disabled={busy || !draft.name.trim()}>{t.tree.saveBtn}</button>
                    <button type="button" className="link" onClick={() => { cancelDictated(); setEditing(null); setSlotKind(null); setAddingParentOf(null); setDraft(emptyDraft()) }}>{t.confirm.cancel}</button>
                  </p>
                </Form>
              </div>
            ) : (
              <>
                {renderFamilyCompass(selectedId)}

                {(currentClose.length > 0 || (current && !readOnly && !selectedLayer)) && (
                  <div className="rel-footer-band">
                    {currentClose.map((c) => (
                      <p key={c.id} style={{ margin: '0 0 0.7rem' }}>
                        <a className="choice-btn voice small-choice" href={`#/person/${c.id}`}>{t.tree.openClose} »</a>
                      </p>
                    ))}
                    {current && !readOnly && !selectedLayer && (
                      currentStories.length > 0 ? (
                        <>
                          <p className="rel-stories-head">{t.tree.storiesLinked}</p>
                          <ul className="rel-stories-list">
                            {currentStories.map((s) => (
                              <li key={s.id}><a href={`#/memory/${s.id}`}><span>{s.title || t.memories.untitled}</span><span>»</span></a></li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <p className="hint after" style={{ margin: 0, textAlign: 'center' }}>{t.tree.noLinkedStories}</p>
                      )
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* Simple sharing block reusing the exact checkbox pattern from "Who may listen" + temporary share link */}
      {!readOnly && (
        <section className="page-block pastel pastel-mint">
          <h2>{t.tree.shareTitle}</h2>
          <p>{t.tree.shareLead}</p>
          {sharing.length === 0 ? (
            <p>{t.tree.shareNone} <a className="link" href="#/people">{t.people.invite}</a></p>
          ) : (
            <ul className="list">
              {sharing.map((p) => (
                <li key={p.id}>
                  <label className="tick">
                    <input type="checkbox" checked={p.open} disabled={busy} onChange={() => toggleSharePerson(p)} />
                    <b>{p.name}</b>
                  </label>
                </li>
              ))}
            </ul>
          )}

          <div className="tree-share-links">
            <h3>{t.tree.tempLinksTitle}</h3>
            <p className="hint after" style={{ marginBottom: '0.65rem' }}>{t.tree.tempLinksLead}</p>
            <label className="tick" style={{ marginBottom: '0.75rem' }}>
              <input type="checkbox" checked={hideNotes} onChange={(e) => setHideNotes(e.target.checked)} />
              <span>{t.tree.hideNotes}</span>
            </label>
            {linkGuard.pending && user ? (
              <Confirm t={t} user={user} onDone={() => linkGuard.run(linkGuard.pending!.work)} onCancel={linkGuard.forget} onLost={() => {}} />
            ) : (
              <p className="row">
                <button type="button" className="quiet" disabled={busy || linkGuard.busy} onClick={() => createTempLink(7)}>{t.tree.makeLink7}</button>
                <button type="button" className="quiet" disabled={busy || linkGuard.busy} onClick={() => createTempLink(30)}>{t.tree.makeLink30}</button>
              </p>
            )}
            <Problem>{linkGuard.error}</Problem>
            {freshLink && (
              <div className="tree-link-box" role="status">
                <p className="tree-link-url">{freshLink.url}</p>
                <p className="row" style={{ marginBottom: 0 }}>
                  <button type="button" className="main small-btn" onClick={copyFreshLink}>{copiedFresh ? t.tree.copiedLink : t.tree.copyLink}</button>
                  <small>{t.tree.expiresOn} {formatShortDate(freshLink.expires_at)}</small>
                </p>
              </div>
            )}
            {shareLinks.length > 0 && (
              <div style={{ marginTop: '0.85rem' }}>
                <p style={{ margin: '0 0 0.4rem', fontWeight: 700 }}>{t.tree.activeLinks}</p>
                <ul className="list">
                  {shareLinks.map((l) => (
                    <li key={l.id}>
                      <span>
                        <b>{t.tree.expiresOn} {formatShortDate(l.expires_at)}</b>
                        {l.hide_notes && <small>{t.tree.hideNotes}</small>}
                      </span>
                      <button type="button" className="link" disabled={busy} onClick={() => revokeTempLink(l.id)}>{t.tree.closeLink}</button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <Problem>{error}</Problem>
        </section>
      )}
    </div>
  )
}

/** Public read-only family tree opened via a temporary share link (`#/tree/<token>`), works without signing in. */
export function PublicTreePage({ t, token }: { t: Text; token: string }) {
  const [data, setData] = useState<{ owner_name: string; expires_at: string; items: Relative[] } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    api<{ owner_name: string; expires_at: string; items: Relative[] }>('GET', `/tree/${encodeURIComponent(token)}`)
      .then((res) => { if (alive) setData(res) })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [token])

  if (failed) {
    return (
      <section className="page-block pastel pastel-coral">
        <h1>{t.tree.publicTitle}</h1>
        <p>{t.tree.publicExpired}</p>
        <p><a className="link" href="#/">{t.tree.publicJoin}</a></p>
      </section>
    )
  }
  if (!data) return null

  return (
    <section>
      <h1>{t.tree.publicTitle}{data.owner_name ? `: ${data.owner_name}` : ''}</h1>
      <p className="lead">{t.tree.publicLead}</p>
      <FamilyTree t={t} readOnly items={data.items} ownerName={data.owner_name} />
      <p className="hint after" style={{ marginTop: '1rem', textAlign: 'center' }}>
        {t.tree.publicJoin} · <a className="link" href="#/">{t.home.first}</a>
      </p>
    </section>
  )
}
