import { describe, expect, it } from 'vitest'
import { buildQuoteMessage, checkQuoteItems, formatQuoteNumber, getQuoteStatus } from './quotes'
import { addDaysISO } from './time'
import { convertQuoteSchema, quoteSchema } from './validations/quote'

const product = { id: 'p1', default_price: 60000, track_stock: true, stock: 3 }
const item = { product_id: 'p1', description: 'Labial', quantity: 2, list_price: 60000 }

describe('getQuoteStatus', () => {
  it('vence al día siguiente de la fecha, no ese mismo día', () => {
    expect(getQuoteStatus('sent', '2027-01-05', '2027-01-05')).toBe('sent')
    expect(getQuoteStatus('sent', '2027-01-05', '2027-01-06')).toBe('expired')
    expect(getQuoteStatus('draft', '2027-01-05', '2027-01-06')).toBe('expired')
  })

  it('una respuesta del cliente no vence', () => {
    expect(getQuoteStatus('accepted', '2027-01-05', '2027-02-01')).toBe('accepted')
    expect(getQuoteStatus('rejected', '2027-01-05', '2027-02-01')).toBe('rejected')
  })
})

describe('checkQuoteItems', () => {
  it('suma las líneas del mismo producto antes de comparar con las existencias', () => {
    expect(checkQuoteItems([item], [product]).shortages).toEqual([])
    expect(checkQuoteItems([item, item], [product]).shortages).toEqual([
      { id: 'p1', description: 'Labial', quantity: 4, available: 3 },
    ])
  })

  it('ignora productos sin control de existencias y líneas sin producto', () => {
    expect(checkQuoteItems([{ ...item, quantity: 9 }], [{ ...product, track_stock: false }]).shortages).toEqual([])
    expect(checkQuoteItems([{ ...item, product_id: null, quantity: 9 }], [product]).shortages).toEqual([])
  })

  it('avisa solo si cambió el precio del producto', () => {
    expect(checkQuoteItems([item], [product]).priceChanges).toEqual([])
    expect(checkQuoteItems([item], [{ ...product, default_price: 65000 }]).priceChanges).toEqual([
      { description: 'Labial', before: 60000, now: 65000 },
    ])
  })
})

it('el mensaje lleva productos, descuento, total y vigencia', () => {
  const message = buildQuoteMessage({
    clientName: 'Laura Gómez',
    items: [{ description: 'Labial', quantity: 2, unit_price: 60000 }],
    discount: 20000,
    shipping: 0,
    total: 100000,
    validUntil: '2027-01-05',
    currency: 'COP',
  }).replace(/\u00a0/g, ' ')
  expect(message).toContain('Hola, Laura.')
  expect(message).toContain('• 2 × Labial: $ 120.000')
  expect(message).toContain('Descuento: −$ 20.000')
  expect(message).toContain('El total es de $ 100.000. Está vigente hasta el 5 de enero.')
  expect(message).not.toContain('Envío')
})

it('formatea el número y suma días entre años', () => {
  expect(formatQuoteNumber(18)).toBe('0018')
  expect(addDaysISO('2026-12-29', 7)).toBe('2027-01-05')
})

describe('validaciones', () => {
  const quote = {
    client_id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    valid_until: '2027-01-05',
    discount: 0,
    shipping_cost: 0,
    items: [{ description: 'Labial', quantity: 1, unit_price: 60000 }],
  }

  it('rechaza un descuento que deja los productos en cero', () => {
    expect(quoteSchema.safeParse(quote).success).toBe(true)
    expect(quoteSchema.safeParse({ ...quote, discount: 60000 }).success).toBe(false)
  })

  it('a crédito exige la fecha del primer pago; de contado no', () => {
    const base = { frequency: 'monthly', first_due_date: '', payment_method: 'cash', total: 60000 }
    expect(convertQuoteSchema.safeParse({ ...base, installments: 0 }).success).toBe(true)
    expect(convertQuoteSchema.safeParse({ ...base, installments: 1 }).success).toBe(false)
  })
})
