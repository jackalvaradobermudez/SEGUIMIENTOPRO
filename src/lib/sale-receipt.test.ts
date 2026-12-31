import { expect, it } from 'vitest'
import { buildReceiptMessage } from './sale-receipt'

const base = {
  clientName: 'Laura Pérez', businessName: 'Belleza Silvia', currency: 'COP',
  items: [{ description: 'Labial', quantity: 2, unit_price: 50000 }],
  discount: 10000, shipping: 5000, total: 95000, paid: 0, dueDate: '2027-01-15', installments: [],
}

it('detalla la compra y lo pendiente', () => {
  expect(buildReceiptMessage(base)).toBe(
    'Hola Laura, este es el recibo de tu compra en Belleza Silvia:\n\n2 x Labial: $100.000\nDescuento: -$10.000\nEnvío: $5.000\n\nTotal: $95.000\nQueda pendiente: $95.000, para el 15 de enero',
  )
})
it('dice que está pagado', () => expect(buildReceiptMessage({ ...base, paid: 95000 })).toContain('Pagado. ¡Gracias!'))
it('lista las cuotas', () => {
  const installments = [{ number: 1, due_date: '2027-01-15', amount: 47500 }, { number: 2, due_date: '2027-01-30', amount: 47500 }]
  expect(buildReceiptMessage({ ...base, installments })).toContain('Tus cuotas:\n15 de enero: $47.500\n30 de enero: $47.500')
})
