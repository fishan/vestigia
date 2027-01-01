import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Relative } from '../web/src/api.ts'
import { adoptLayerNode, composeTreeWithLayers, detectDefaultAnchor, type SharedTreeLayer } from '../web/src/treeLayers.ts'
import { CARD_H, CARD_W, computeTreeLayout, ME_ID } from '../web/src/treeLayout.ts'

const elenaTree: Relative[] = [
  { id: 'p1', role: 'parent', label: 'Мама', name: 'Тамара Матвеевна', years: '1948', note: '', person_ids: ['u-mom'], partner_ids: ['p2'] },
  { id: 'p2', role: 'parent', label: 'Папа', name: 'Виктор Петрович', years: '1945–2019', note: '', person_ids: [], partner_ids: ['p1'] },
  { id: 'gp1', role: 'grandparent', label: 'Дед по маме', name: 'Матвей Иванович', years: '1924–1999', note: '', person_ids: [], partner_ids: ['gp2'] },
  { id: 'gp2', role: 'grandparent', label: 'Бабушка по маме', name: 'Клавдия Семёновна', years: '1927–2008', note: '', person_ids: [], partner_ids: ['gp1'] },
]
elenaTree[0]!.parent_ids = ['gp1', 'gp2']

const momLayer: SharedTreeLayer = {
  person: { id: 'u-mom', name: 'Мама Тамара', avatar: null },
  items: [
    { id: 'm-dad', role: 'parent', label: 'Папа', name: 'Матвей Иванович', years: '1924–1999', note: '', person_ids: [], partner_ids: ['m-mom'] },
    { id: 'm-mom', role: 'parent', label: 'Мама', name: 'Клавдия Семёновна', years: '1927–2008', note: '', person_ids: [], parent_ids: ['m-ggf', 'm-ggm'], partner_ids: ['m-dad'] },
    { id: 'm-ggf', role: 'grandparent', label: 'Дед', name: 'Семён Архипович', years: '1899–1968', note: 'Строил мельницы', person_ids: [], partner_ids: ['m-ggm'] },
    { id: 'm-ggm', role: 'grandparent', label: 'Бабушка', name: 'Вера Васильевна', years: '1903–1982', note: '', person_ids: [], partner_ids: ['m-ggf'] },
    { id: 'm-dau', role: 'child', label: 'Дочь', name: 'Елена', years: '1971', note: '', person_ids: ['u-elena'], parent_ids: [ME_ID] },
  ],
}

const halfSisterLayer: SharedTreeLayer = {
  person: { id: 'u-irina', name: 'Ирина', avatar: null },
  items: [
    { id: 'i-dad', role: 'parent', label: 'Папа', name: 'Виктор Петрович', years: '1945–2019', note: '', person_ids: [], partner_ids: ['i-mom'] },
    { id: 'i-mom', role: 'parent', label: 'Мама', name: 'Надежда Ильинична', years: '1952', note: 'Вторая жена отца', person_ids: [], partner_ids: ['i-dad'] },
    { id: 'i-son', role: 'child', label: 'Сын', name: 'Максим', years: '2004', note: '', person_ids: [], parent_ids: [ME_ID] },
  ],
}

test('direct bridge (Mama) + shared-ancestor bridge (half-sister via Father) overlay cleanly with zero duplicates and zero overlaps', () => {
  const momAnchor = detectDefaultAnchor(elenaTree, 'u-elena', momLayer)
  assert.deepEqual(momAnchor, { myId: 'p1', theirId: ME_ID })

  const irinaAnchor = detectDefaultAnchor(elenaTree, 'u-elena', halfSisterLayer)
  assert.deepEqual(irinaAnchor, { myId: 'p2', theirId: 'i-dad' })

  const composed = composeTreeWithLayers(elenaTree, 'u-elena', [
    { layer: momLayer, anchor: momAnchor! },
    { layer: halfSisterLayer, anchor: irinaAnchor! },
  ])

  // Mama's layer adds ONLY her two new ancestors (Семён & Вера) — no duplicate Матвей, Клавдия, or Елена!
  assert.equal(composed.addedCountByLayer.get('u-mom'), 2)
  // Irina's layer adds Ирина, Надежда, Максим (3 new) — no duplicate Виктор Петрович!
  assert.equal(composed.addedCountByLayer.get('u-irina'), 3)

  const layout = computeTreeLayout(composed.items, 'top-down')
  for (let i = 0; i < layout.nodes.length; i++) {
    const a = layout.nodes[i]!
    for (let j = i + 1; j < layout.nodes.length; j++) {
      const b = layout.nodes[j]!
      const ox = a.x < b.x + CARD_W + 8 && b.x < a.x + CARD_W + 8
      const oy = a.y < b.y + CARD_H + 8 && b.y < a.y + CARD_H + 8
      assert.ok(!(ox && oy), `Layer-composed cards ${a.id} and ${b.id} overlap`)
    }
  }

  // Adopting one card from Mama's layer wires it directly to real Клавдия (gp2)
  const semyonId = 'layer:u-mom:m-ggf'
  const adopted = adoptLayerNode(elenaTree, semyonId, composed.items, composed.layerMeta)
  assert.ok(adopted)
  assert.equal(adopted.nextItems.length, elenaTree.length + 1)
  const updatedGp2 = adopted.nextItems.find((r) => r.id === 'gp2')!
  assert.ok(updatedGp2.parent_ids?.includes(adopted.newId), 'Klavdia should link to newly adopted father Semyon')
})
