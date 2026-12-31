import { describe, expect, it } from 'vitest'
import { addProduct, bestSellers, changeQuantity, firstInstallment, lastPurchases, linesInCategory, moveDueDate, payModeOf, percentOf, quantityOf, removeProduct, searchLines } from './sale-bag'

const product = (id: string, name: string, stock = 1, category = 'Maquillaje') => ({
  id, name, sku: null, category, default_price: 51900, track_stock: true, stock,
})
const roma = product('a', 'Labial Mate Mary Kay Red Roma')
const nude = product('b', 'Labial Mate Mary Kay Delicato Nude', 0)
const wish = product('c', 'Wish Eau de Toilette', 0, 'Fragancias')
const products = [roma, nude, wish]

describe('la bolsa', () => {
  it('suma sobre la misma línea y conserva el precio cambiado', () => {
    const items = addProduct([], roma).map((i) => ({ ...i, unit_price: 40000 }))
    expect(addProduct(items, roma)).toEqual([{ product_id: 'a', description: roma.name, quantity: 2, unit_price: 40000 }])
  })
  it('quita la línea al llegar a cero y no toca las demás', () => {
    const items = addProduct(addProduct([], roma), wish)
    expect(removeProduct(items, 'a').map((i) => i.product_id)).toEqual(['c'])
    expect(removeProduct(items, 'x')).toEqual(items)
    expect(changeQuantity(items, 1, 2)[1].quantity).toBe(3)
  })
  it('cuenta el mismo producto en varias líneas de un borrador viejo', () => {
    const line = addProduct([], roma)[0]
    expect(quantityOf([line, { ...line, unit_price: 1 }], 'a')).toBe(2)
  })
})

describe('lo que se muestra', () => {
  it('pone primero lo que hay en casa y agrupa los tonos', () => {
    const lines = linesInCategory([wish, nude, roma], null)
    expect(lines.map((l) => [l.title, l.options.length])).toEqual([['Labial Mate Mary Kay', 2], ['Wish Eau de Toilette', 1]])
    expect(linesInCategory(products, 'Fragancias')).toHaveLength(1)
  })
  it('ordena los más vendidos sumando tonos', () => {
    expect(bestSellers(products, { a: 1, b: 2, c: 2 }).map((l) => l.title)).toEqual(['Labial Mate Mary Kay', 'Wish Eau de Toilette'])
    expect(bestSellers(products, {})).toEqual([])
  })
  it('muestra la línea o el tono, según lo buscado', () => {
    expect(searchLines(products, 'labial mate').map((l) => l.options.length)).toEqual([2])
    expect(searchLines(products, 'red roma').map((l) => l.title)).toEqual([roma.name])
  })
  it('toma solo la última compra de cada cliente', () => {
    const row = (client_id: string, product_id: string, sale_date: string) => ({ client_id, product_id, sale_date })
    expect(lastPurchases([row('1', 'a', '2026-12-02'), row('1', 'b', '2026-12-02'), row('2', 'c', '2026-12-01'), row('1', 'c', '2026-11-01')])).toEqual({
      '1': { date: '2026-12-02', productIds: ['a', 'b'] },
      '2': { date: '2026-12-01', productIds: ['c'] },
    })
  })
})

describe('el cobro', () => {
  it('reconoce la forma de pago de un borrador', () => {
    expect(payModeOf({ sale_type: 'cash', installments: 1 })).toBe('now')
    expect(payModeOf({ sale_type: 'credit', installments: 1 })).toBe('later')
    expect(payModeOf({ sale_type: 'credit', installments: 3 })).toBe('parts')
  })
  it('propone la primera cuota un periodo después', () => {
    expect(firstInstallment('2026-12-31', 'biweekly')).toBe('2027-01-15')
    expect(firstInstallment('2027-01-31', 'monthly')).toBe('2027-02-28')
  })
  it('calcula el porcentaje', () => expect(percentOf(54900, 10)).toBe(5490))
})

describe('al cambiar la fecha de la venta', () => {
  const sale = { sale_date: '2026-12-20', due_date: '2027-01-04', installments: 1, installment_frequency: 'monthly' as const }
  it('corre el plazo propuesto y respeta la fecha elegida a mano', () => {
    expect(moveDueDate(sale, '2026-12-31', 0)).toBe('2027-01-15')
    expect(moveDueDate({ ...sale, due_date: '2027-01-09' }, '2026-12-31', 0)).toBe('2027-01-09')
    expect(moveDueDate({ ...sale, due_date: '2027-01-09' }, '2026-12-31', 20)).toBe('2027-01-20')
    expect(moveDueDate({ ...sale, due_date: '' }, '2026-12-31', 0)).toBe('')
  })
  it('corre la primera cuota si era la propuesta', () => {
    const parts = { ...sale, installments: 3, installment_frequency: 'biweekly' as const }
    expect(moveDueDate(parts, '2026-12-31', 0)).toBe('2027-01-15')
    expect(moveDueDate({ ...parts, due_date: '2027-01-08' }, '2026-12-31', 0)).toBe('2027-01-08')
  })
})
