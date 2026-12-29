import { describe, expect, it } from 'vitest'
import { orderTotals } from './orders'
import { parseLevels, quarterEnd, REFERENCE_LEVELS, summarizeQuarter } from './points'
import { orderSchema, periodSchema } from './validations/order'

const row = {
  id: 'q1',
  starts_on: '2026-12-16',
  ends_on: '2027-03-15',
  levels: REFERENCE_LEVELS,
  goal_points: 4800,
  is_confirmed: false,
  ordered_points: 1620,
  pending_points: 500,
  adjusted_points: 0,
  sold_points: 1140,
  sold_items_without_points: 0,
}

describe('summarizeQuarter', () => {
  it('calcula faltante, días y ritmo semanal como en el diseño', () => {
    const q = summarizeQuarter(row, '2026-12-29')
    expect(q).toMatchObject({ total: 1620, missing: 3180, daysLeft: 76, perWeek: 293, percent: 33.75, unsold: 480 })
    expect(q).toMatchObject({ goalName: 'Estrella Rubí', reached: null, isActive: true })
  })

  it('los pedidos por recibir no avanzan la meta; los puntos a mano sí', () => {
    const q = summarizeQuarter({ ...row, adjusted_points: 2000 }, '2026-12-29')
    expect(q).toMatchObject({ total: 3620, pending: 500, reached: 'Estrella Zafiro' })
  })

  it('en la última semana no promedia, y el último día todavía cuenta', () => {
    expect(summarizeQuarter(row, '2027-03-10').perWeek).toBeNull()
    expect(summarizeQuarter(row, '2027-03-15')).toMatchObject({ daysLeft: 0, isActive: true })
    expect(summarizeQuarter(row, '2027-03-16')).toMatchObject({ daysLeft: -1, isActive: false })
  })

  it('superar la meta no da faltante ni porcentaje imposible', () => {
    expect(summarizeQuarter({ ...row, ordered_points: 9000 }, '2026-12-29')).toMatchObject({ missing: 0, percent: 100 })
    expect(summarizeQuarter({ ...row, adjusted_points: -5000 }, '2026-12-29').percent).toBe(0)
  })
})

describe('quarterEnd', () => {
  it('termina el día antes, tres meses después', () => {
    expect(quarterEnd('2026-12-16')).toBe('2027-03-15')
    expect(quarterEnd('2027-01-01')).toBe('2027-03-31')
    expect(quarterEnd('2026-11-30')).toBe('2027-02-28')
  })
})

describe('parseLevels', () => {
  it('ordena y descarta lo que no es un nivel', () => {
    expect(parseLevels([{ name: 'B', points: 20 }, null, { name: '', points: 5 }, { name: 'A', points: '10' }])).toEqual([
      { name: 'A', points: 10 },
      { name: 'B', points: 20 },
    ])
    expect(parseLevels('x')).toEqual([])
  })
})

describe('orderTotals', () => {
  it('suma como el pedido del diseño', () => {
    const items = [
      { quantity: 10, unit_price: 240000, unit_points: 60 },
      { quantity: '20', unit_price: '60000', unit_points: '15' },
      { quantity: 8, unit_price: 100000, unit_points: null },
    ]
    expect(orderTotals(items, 50)).toEqual({ subtotal: 4400000, total: 2200000, units: 38, points: 900 })
  })
})

describe('orderSchema', () => {
  const item = { product_id: 'a0000000-0000-4000-8000-000000000001', description: 'x', quantity: 1, unit_price: 1, unit_points: '' }
  const order = { order_date: '2026-12-29', discount_percent: 50, items: [item] }

  it('distingue puntos vacíos de cero', () => {
    expect(orderSchema.parse(order).items[0].unit_points).toBeNull()
    expect(orderSchema.parse({ ...order, items: [{ ...item, unit_points: '0' }] }).items[0].unit_points).toBe(0)
  })

  it('no acepta el mismo producto dos veces ni 100 % de descuento', () => {
    expect(orderSchema.safeParse({ ...order, items: [item, item] }).success).toBe(false)
    expect(orderSchema.safeParse({ ...order, discount_percent: 100 }).success).toBe(false)
  })
})

describe('periodSchema', () => {
  const period = { starts_on: '2026-12-16', ends_on: '2027-03-15', levels: REFERENCE_LEVELS, goal: 1, is_confirmed: false }

  it('exige fechas en orden, puntos distintos y una meta que exista', () => {
    expect(periodSchema.safeParse(period).success).toBe(true)
    expect(periodSchema.safeParse({ ...period, ends_on: '2026-12-16' }).success).toBe(false)
    expect(periodSchema.safeParse({ ...period, goal: 4 }).success).toBe(false)
    expect(periodSchema.safeParse({ ...period, levels: [REFERENCE_LEVELS[0], REFERENCE_LEVELS[0]] }).success).toBe(false)
  })
})
