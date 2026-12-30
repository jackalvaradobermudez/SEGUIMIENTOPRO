import { describe, expect, it } from 'vitest'
import { saleSchema } from './sale'

const base = {
  client_id: '7b0f5c1e-3a55-4b6e-9d57-0c8a5a3f1b11',
  sale_type: 'credit',
  sale_date: '2026-12-30',
  due_date: '2027-01-15',
  payment_method: 'cash',
}
const item = { description: 'Labial', quantity: 2, unit_price: 50_000 }

describe('saleSchema con saldo anterior', () => {
  it('sin saldo anterior exige al menos un producto', () => {
    expect(saleSchema.safeParse({ ...base, items: [] }).success).toBe(false)
    expect(saleSchema.parse({ ...base, items: [item] }).previous_balance).toBe(0)
  })

  it('permite cobrar solo el saldo anterior, sin productos', () => {
    expect(saleSchema.safeParse({ ...base, items: [], previous_balance: 80_000 }).success).toBe(true)
  })

  it('el descuento no puede rebajar el saldo anterior', () => {
    expect(saleSchema.safeParse({ ...base, items: [item], previous_balance: 80_000, discount: 100_000 }).success).toBe(true)
    expect(saleSchema.safeParse({ ...base, items: [item], previous_balance: 80_000, discount: 100_001 }).success).toBe(false)
  })

  it('rechaza un saldo anterior negativo', () => {
    expect(saleSchema.safeParse({ ...base, items: [item], previous_balance: -1 }).success).toBe(false)
  })
})
