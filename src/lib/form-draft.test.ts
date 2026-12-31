import { describe, expect, it } from 'vitest'
import { DRAFT_DAYS, parseDrafts, pickDraft, reviveItems, type Draft } from './form-draft'

const NOW = 1_800_000_000_000
const draft = (id: string, savedAt: number, clientId = ''): Draft => ({
  id,
  savedAt,
  today: '2026-12-31',
  values: { client_id: clientId, items: [{ description: 'Labial', quantity: 1 }] },
})

describe('parseDrafts', () => {
  it('ordena del más reciente al más viejo y descarta los vencidos', () => {
    const raw = JSON.stringify([draft('a', NOW - 1000), draft('b', NOW), draft('c', NOW - DRAFT_DAYS * 86_400_000)])
    expect(parseDrafts(raw, NOW).map((d) => d.id)).toEqual(['b', 'a'])
  })

  it('ignora lo que no tenga forma de borrador', () => {
    expect(parseDrafts('', NOW)).toEqual([])
    expect(parseDrafts('{"id":1}', NOW)).toEqual([])
    expect(parseDrafts(JSON.stringify([null, { id: 'x' }, { ...draft('y', NOW), values: { items: [null] } }]), NOW)).toEqual([])
  })
})

describe('pickDraft', () => {
  it('desde la ficha de un cliente nunca retoma el de otro', () => {
    const ana = draft('a', NOW, 'ana')
    const none = draft('b', NOW - 1)
    expect(pickDraft([ana])?.id).toBe('a')
    expect(pickDraft([ana], 'luz')).toBeNull()
    expect(pickDraft([ana, none], 'luz')?.id).toBe('b')
    expect(pickDraft([none, ana], 'ana')?.id).toBe('a')
  })
})

describe('reviveItems', () => {
  const blank = { description: '', quantity: 1 }
  const item = (product_id: string, quantity: number) => ({ product_id, description: product_id, quantity })

  it('quita los productos que ya no existen y avisa cuántos', () => {
    expect(reviveItems([item('a', 2), item('b', 1)], new Set(['a']), [], blank)).toEqual({ items: [item('a', 2)], removed: 1 })
    expect(reviveItems([item('b', 1)], new Set(['a']), [], blank)).toEqual({ items: [blank], removed: 1 })
  })

  it('suma lo del catálogo sin repetir líneas ni dejar vacías', () => {
    const { items } = reviveItems<{ product_id?: string; description: string; quantity: number }>(
      [item('a', 2), blank],
      new Set(['a', 'b']),
      [item('a', 5), item('b', 1)],
      blank,
    )
    expect(items).toEqual([item('a', 5), item('b', 1)])
  })
})
