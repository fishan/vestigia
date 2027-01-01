import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Relative } from '../web/src/api.ts'
import { CARD_H, CARD_W, computeTreeLayout, ME_ID } from '../web/src/treeLayout.ts'

const extendedFamily: Relative[] = [
  { id: 'gg1', role: 'great_grandparent', label: 'Прадед', name: 'Фёдор', years: '1898–1972', note: '', person_ids: [], partner_ids: ['gg2'] },
  { id: 'gg2', role: 'great_grandparent', label: 'Прабабушка', name: 'Агриппина', years: '1902–1986', note: '', person_ids: [], partner_ids: ['gg1'] },
  { id: 'gp1', role: 'grandparent', label: 'Дед (мама)', name: 'Матвей', years: '1924–1999', note: '', person_ids: [], parent_ids: ['gg1', 'gg2'], partner_ids: ['gp2'] },
  { id: 'gp2', role: 'grandparent', label: 'Бабушка (мама)', name: 'Клавдия', years: '1927–2008', note: '', person_ids: [], partner_ids: ['gp1'] },
  { id: 'gu1', role: 'grand_uncle_aunt', label: 'Брат деда', name: 'Дед Василий', years: '1929–2004', note: '', person_ids: [], parent_ids: ['gg1', 'gg2'] },
  { id: 'gp3', role: 'grandparent', label: 'Дед (папа)', name: 'Пётр', years: '1921–1994', note: '', person_ids: [], partner_ids: ['gp4'] },
  { id: 'gp4', role: 'grandparent', label: 'Бабушка (папа)', name: 'Нина', years: '1923–2005', note: '', person_ids: [], partner_ids: ['gp3'] },
  { id: 'p1', role: 'parent', label: 'Мама', name: 'Тамара', years: '1948', note: '', person_ids: [], parent_ids: ['gp1', 'gp2'], partner_ids: ['p2'] },
  { id: 'a1', role: 'aunt_uncle', label: 'Тётя', name: 'Галина', years: '1953', note: '', person_ids: [], parent_ids: ['gp1', 'gp2'] },
  { id: 'p2', role: 'parent', label: 'Папа', name: 'Виктор', years: '1945–2019', note: '', person_ids: [], parent_ids: ['gp3', 'gp4'], partner_ids: ['p1'] },
  { id: 'p3', role: 'aunt_uncle', label: 'Дядя', name: 'Николай', years: '1950–2021', note: '', person_ids: [], parent_ids: ['gp3', 'gp4'] },
  { id: 'il1', role: 'in_law_parent', label: 'Свёкор', name: 'Александр', years: '1942–2015', note: '', person_ids: [], partner_ids: ['il2'] },
  { id: 'il2', role: 'in_law_parent', label: 'Свекровь', name: 'Людмила', years: '1946', note: '', person_ids: [], partner_ids: ['il1'] },
  { id: 'm1', role: 'spouse', label: 'Муж', name: 'Сергей', years: '1969', note: '', person_ids: [], parent_ids: ['il1', 'il2'], partner_ids: ['me'] },
  { id: 'm2', role: 'sibling', label: 'Сестра', name: 'Ольга', years: '1974', note: '', person_ids: [], parent_ids: ['p1', 'p2'] },
  { id: 'cs1', role: 'cousin', label: 'Двоюродная', name: 'Светлана', years: '1976', note: '', person_ids: [], parent_ids: ['a1'] },
  { id: 'cs2', role: 'cousin', label: 'Двоюродный', name: 'Андрей', years: '1975', note: '', person_ids: [], parent_ids: ['p3'] },
  { id: 'c1', role: 'child', label: 'Дочь', name: 'Мария', years: '1995', note: '', person_ids: [], parent_ids: ['me', 'm1'], partner_ids: ['ic1'] },
  { id: 'ic1', role: 'in_law_child', label: 'Зять', name: 'Павел', years: '1993', note: '', person_ids: [], partner_ids: ['c1'] },
  { id: 'c2', role: 'child', label: 'Сын', name: 'Дмитрий', years: '1999', note: '', person_ids: [], parent_ids: ['me', 'm1'] },
  { id: 'np1', role: 'nephew_niece', label: 'Племянник', name: 'Егор', years: '2002', note: '', person_ids: [], parent_ids: ['m2'] },
  { id: 'gc1', role: 'grandchild', label: 'Внук', name: 'Артём', years: '2021', note: '', person_ids: [], parent_ids: ['c2'] },
  { id: 'gc2', role: 'grandchild', label: 'Внучка', name: 'Алиса', years: '2024', note: '', person_ids: [], parent_ids: ['c1', 'ic1'] },
]

test('extended 24-person family tree has zero overlapping cards, balanced rows, and crisp generational alignment', () => {
  const layout = computeTreeLayout(extendedFamily)
  assert.equal(layout.nodes.length, 24)
  assert.equal(layout.rows.length, 6)

  // Every card stays inside canvas bounds with zero overlaps
  for (let i = 0; i < layout.nodes.length; i++) {
    const a = layout.nodes[i]!
    assert.ok(a.x >= 0 && a.x + CARD_W <= layout.width, `${a.id} out of horizontal bounds`)
    assert.ok(a.y >= 0 && a.y + CARD_H <= layout.height, `${a.id} out of vertical bounds`)
    for (let j = i + 1; j < layout.nodes.length; j++) {
      const b = layout.nodes[j]!
      const overlapX = a.x < b.x + CARD_W + 8 && b.x < a.x + CARD_W + 8
      const overlapY = a.y < b.y + CARD_H + 8 && b.y < a.y + CARD_H + 8
      assert.ok(!(overlapX && overlapY), `Cards ${a.id} and ${b.id} overlap`)
    }
  }

  // 'me' is centered reasonably inside the tree (not shoved against the far left edge!)
  const me = layout.nodes.find((n) => n.id === ME_ID)!
  const meRelX = (me.x + CARD_W / 2) / layout.width
  assert.ok(meRelX > 0.25 && meRelX < 0.78, `ME should be balanced inside tree, got ratio ${meRelX.toFixed(2)}`)

  // Maternal grandparents sit to the left of paternal grandparents
  const byId = new Map(layout.nodes.map((n) => [n.id, n]))
  assert.ok(byId.get('gp1')!.x < byId.get('gp3')!.x, 'maternal grandparents should stand left of paternal grandparents')
  // Grandfather's brother sits in the exact same generation row as grandfather
  assert.equal(byId.get('gu1')!.y, byId.get('gp1')!.y)
  // Cousins sit in the exact same generation row as 'me'
  assert.equal(byId.get('cs1')!.y, me.y)
  assert.equal(byId.get('cs2')!.y, me.y)
  // Nephew sits in the exact same generation row as children
  assert.equal(byId.get('np1')!.y, byId.get('c1')!.y)

  // Verify zero crossing parent-child branches between adjacent generations
  const familyAnchors = layout.familyEdges.map((fe) => {
    const pNodes = fe.parents.map((id) => byId.get(id)!).filter(Boolean)
    const cNodes = fe.children.map((id) => byId.get(id)!).filter(Boolean)
    const px = pNodes.reduce((s, n) => s + n.x + CARD_W / 2, 0) / pNodes.length
    const pGen = pNodes[0]!.gen
    return cNodes.map((c) => ({ pGen, px, cx: c.x + CARD_W / 2, cGen: c.gen, key: `${fe.key}->${c.id}` }))
  }).flat()
  for (let i = 0; i < familyAnchors.length; i++) {
    for (let j = i + 1; j < familyAnchors.length; j++) {
      const a = familyAnchors[i]!
      const b = familyAnchors[j]!
      if (a.pGen !== b.pGen || a.cGen !== b.cGen) continue
      if (Math.abs(a.px - b.px) < 1) continue
      const crosses = (a.px < b.px && a.cx > b.cx) || (a.px > b.px && a.cx < b.cx)
      assert.ok(!crosses, `Branches ${a.key} and ${b.key} cross!`)
    }
  }
})

test('living tree (bottom-up) puts ancestors at roots (bottom) and children/grandchildren at crown (top) with zero overlaps', () => {
  const layout = computeTreeLayout(extendedFamily, 'bottom-up')
  assert.equal(layout.nodes.length, 24)
  const byId = new Map(layout.nodes.map((n) => [n.id, n]))
  assert.ok(byId.get('gg1')!.y > byId.get('gp1')!.y, 'great-grandparents below grandparents')
  assert.ok(byId.get('gp1')!.y > byId.get('p1')!.y, 'grandparents below parents')
  assert.ok(byId.get('p1')!.y > byId.get(ME_ID)!.y, 'parents below me')
  assert.ok(byId.get(ME_ID)!.y > byId.get('c1')!.y, 'me below children')
  assert.ok(byId.get('c1')!.y > byId.get('gc1')!.y, 'children below grandchildren')
  for (let i = 0; i < layout.nodes.length; i++) {
    const a = layout.nodes[i]!
    for (let j = i + 1; j < layout.nodes.length; j++) {
      const b = layout.nodes[j]!
      const overlapX = a.x < b.x + CARD_W + 8 && b.x < a.x + CARD_W + 8
      const overlapY = a.y < b.y + CARD_H + 8 && b.y < a.y + CARD_H + 8
      assert.ok(!(overlapX && overlapY), `Cards ${a.id} and ${b.id} overlap in bottom-up mode`)
    }
  }
})
