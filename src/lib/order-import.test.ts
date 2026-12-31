import { describe, expect, it } from 'vitest'
import {
  buildItems,
  defaultWholeSets,
  importNotes,
  importRows,
  matchRow,
  share,
  type ImportOption,
  type Link,
} from './order-import'
import { checkOrder, parseOrderPdf } from './order-pdf'
import type { PdfText } from './price-list-pdf'

// Orden inventada con la forma del PDF de Mary Kay.
const at = (x: number, y: number, text: string): PdfText => ({ x, y, text, width: text.length * 3.5 })

const line = (y: number, code: string, name: string[], price: string, points: number, quantity: number, subtotal: string) => [
  at(14, y, code),
  ...name.map((text, i) => at(72, y + 1 + i * 11, text)),
  at(189, y, `$ ${price}`),
  at(189, y + 10, `Puntos: ${points}`),
  at(272, y, String(quantity)),
  at(315, y, `$ ${subtotal}`),
]
const component = (y: number, name: string, sku: string, quantity: number) => [
  at(77, y, name),
  at(74, y + 19, `SKU: ${sku}`),
  at(74, y + 60, 'Cantidad'),
  at(74, y + 72, String(quantity)),
]
const header = (y: number) => [at(13, y, 'Código'), at(74, y, 'Producto'), at(190, y, 'Sección 1'), at(261, y, 'Cantidad'), at(314, y, 'Subtotal')]

const PAGES: PdfText[][] = [
  [
    at(11, 176, 'Número de la Orden:'), at(159, 176, '900001'),
    at(11, 190, 'Fecha de la Orden:'), at(159, 190, '05.12.2026'),
    at(378, 173, 'Total Sección 1'), at(497, 173, '$ 999'),
    at(378, 208, '40,00% de Descuento'), at(494, 208, '-$ 999'),
    at(378, 256, 'Puntos'), at(521, 256, '262'),
    at(378, 267, 'Proceso logístico'), at(528, 267, '$ 0'),
    at(378, 292, 'Monto Total de la'), at(491, 292, '$ 285.000'),
    at(11, 447, 'Lista de productos de la Orden'),
    at(11, 466, 'Productos de Sección 1'),
    ...header(477),
    ...line(503, '10000001', ['Crema de', 'Prueba®'], '50.000', 25, 1, '50.000'),
    ...line(588, '10000009', ['Set de Prueba', '20% OFF'], '125.000', 81, 2, '250.000'),
    at(15, 665, 'Incluye'),
    ...component(677, 'Crema de Prueba®', '10000001', 2),
    at(536, 831, 'Page: 1 of 2'),
  ],
  [
    // El salto de página repite la última cantidad.
    at(74, 18, 'Cantidad'), at(74, 30, '2'),
    ...component(46, 'Gel de Prueba', '10000002', 2),
    ...component(134, 'Tónico de Prueba', '10000003', 2),
    ...line(324, '10000004', ['Rubor de Prueba'], '25.000', 15, 3, '75.000'),
    at(101, 337, 'Coral Sky (Mate, Brill'), at(101, 348, 'ante)'),
    at(159, 576, 'Sección 1'), at(321, 576, '$ 375.000'),
    at(159, 589, '40,00% Descuento'), at(321, 589, '$ 999'),
    at(11, 618, 'Bonus'),
    ...header(631),
    ...line(648, '10000005', ['Protector', '2 X 30% OFF'], '100.000', 30, 1, '100.000'),
    at(15, 725, 'Incluye'),
    ...component(737, 'Protector Solar', '10000006', 2),
    at(11, 820, 'Resumen de la Transacción'),
  ],
]

const option = (id: string, extra: Partial<ImportOption>): ImportOption => ({
  id, productId: id, catalogId: null, name: id, sku: null, category: null, default_price: 0, points: null,
  image_url: null, track_stock: true, stock: 0, isActive: true, ...extra,
})
const CATALOG = [
  option('crema', { name: 'Crema de Prueba', sku: '10000001', default_price: 50000, points: 25 }),
  option('gel', { name: 'Gel de Prueba', sku: '10000002', default_price: 60000, points: 30 }),
  option('set', { name: 'Set de Prueba', sku: '10000009', default_price: 150000, points: 81 }),
]
const order = parseOrderPdf(PAGES)!

describe('parseOrderPdf', () => {
  it('lee encabezado, sets partidos entre páginas, tonos y Bonus', () => {
    expect(order).toMatchObject({ number: '900001', date: '2026-12-05', discountPercent: 40, points: 262, total: 285000, unreadable: [] })
    expect(order.lines.map((l) => [l.code, l.name, l.quantity])).toEqual([
      ['10000001', 'Crema de Prueba®', 1],
      ['10000009', 'Set de Prueba', 2],
      ['10000004', 'Rubor de Prueba Coral Sky', 3],
      ['10000005', 'Protector 2 X', 1],
    ])
    expect(order.lines[1].components).toEqual([
      { sku: '10000001', name: 'Crema de Prueba®', quantity: 2 },
      { sku: '10000002', name: 'Gel de Prueba', quantity: 2 },
      { sku: '10000003', name: 'Tónico de Prueba', quantity: 2 },
    ])
  })

  it('avisa cuando lo leído no suma lo que dice la orden', () => {
    expect(checkOrder(order)).toEqual([])
    expect(checkOrder({ ...order, lines: order.lines.slice(1) })).toHaveLength(2)
    expect(checkOrder({ ...order, unreadable: ['10000007'] })[0]).toContain('10000007')
  })

  it('rechaza otro PDF', () => {
    expect(parseOrderPdf([[at(10, 10, 'Factura de energía')]])).toBeNull()
  })
})

describe('share', () => {
  it('le da al único valor desconocido lo que queda del precio del set', () => {
    expect(share(100, [{ value: 50, units: 1 }, { value: null, units: 1 }], 200)).toEqual([25, 75])
  })
  it('usa el promedio si faltan varios, y partes iguales si no se conoce ninguno', () => {
    expect(share(90, [{ value: 10, units: 1 }, { value: null, units: 1 }, { value: null, units: 1 }], 200)).toEqual([30, 30, 30])
    expect(share(90, [{ value: null, units: 1 }, { value: null, units: 2 }], null)).toEqual([30, 60])
  })
})

const link = (sku: string, name: string): Link => {
  const match = matchRow({ sku, name }, CATALOG)
  return match ? { kind: 'option', optionId: match.option.id } : { kind: 'new', price: 1000 }
}

describe('importar', () => {
  it('suma lo suelto con lo del set y conserva el total y los puntos exactos', () => {
    const rows = importRows(order, new Set(), CATALOG)
    expect(rows.map((r) => [r.sku, r.units, r.fromSet])).toEqual([
      ['10000001', 3, true],
      ['10000002', 2, true],
      ['10000003', 2, true],
      ['10000004', 3, false],
      ['10000006', 2, true],
    ])
    const items = buildItems(rows.map((row) => ({ row, arrived: row.units, link: link(row.sku, row.name) })), CATALOG, true)
    expect(items.reduce((sum, i) => sum + i.quantity * i.unit_price, 0)).toBe(475000)
    expect(items.reduce((sum, i) => sum + Math.round(i.quantity * i.unit_points * 100), 0)).toBe(26200)
    expect(items[3]).toMatchObject({ unit_price: 25000, unit_points: 15, from_set: false })
    expect(items[2].new_product).toMatchObject({ sku: '10000003', price: 1000, points: null })
  })

  it('deja completo el set del que ya hay existencias', () => {
    expect(defaultWholeSets(order, CATALOG).size).toBe(0)
    const withStock = CATALOG.map((o) => (o.id === 'set' ? { ...o, stock: 2 } : o))
    const whole = defaultWholeSets(order, withStock)
    expect([...whole]).toEqual(['10000009'])
    expect(importRows(order, whole, withStock).find((r) => r.sku === '10000009')).toMatchObject({ units: 2, price: 250000, fromSet: false })
  })

  it('no cuenta lo que no llegó y lo deja en las notas', () => {
    const rows = importRows(order, new Set(), CATALOG).map((row) => ({
      row,
      arrived: row.sku === '10000004' ? 1 : row.sku === '10000006' ? 0 : row.units,
      link: link(row.sku, row.name),
    }))
    const items = buildItems(rows, CATALOG, true)
    expect(items).toHaveLength(4)
    expect(items[3]).toMatchObject({ quantity: 1, unit_price: 25000 })
    expect(importNotes(order, rows)).toBe('Orden Mary Kay 900001\nNo llegó:\n2 × Rubor de Prueba Coral Sky\n2 × Protector Solar')
  })

  it('une dos filas que el usuario marcó como el mismo producto', () => {
    const rows = importRows(order, new Set(), CATALOG).slice(0, 2)
    const items = buildItems(rows.map((row) => ({ row, arrived: row.units, link: { kind: 'option' as const, optionId: 'gel' } })), CATALOG, true)
    expect(items).toHaveLength(1)
    expect(items[0].quantity).toBe(5)
  })
})

describe('matchRow', () => {
  const options = [
    option('viejo', { name: 'Loción Efecto Firme Volu Repair', sku: '10000010' }),
    option('perfume', { name: 'Perfume Edge Eau de Parfum' }),
    option('otro', { name: 'Perfume Eau de Parfum', sku: '10000011' }),
  ]
  it('reconoce por nombre solo lo que no tiene SKU; lo demás es una sugerencia', () => {
    expect(matchRow({ sku: '1', name: 'Perfume Edge® Eau de Parfum' }, options)).toMatchObject({ option: { id: 'perfume' }, by: 'name' })
    expect(matchRow({ sku: '1', name: 'Loción Efecto Firme Volu™ Repair® Avanzada' }, options)).toMatchObject({ option: { id: 'viejo' }, by: 'maybe' })
    expect(matchRow({ sku: '1', name: 'Labial Rojo' }, options)).toBeNull()
  })
})
