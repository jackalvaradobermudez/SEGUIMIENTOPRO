import { describe, expect, it } from 'vitest'
import { createSlug, requestMessage, requestSchema } from './public-catalog'

const UUID = '11111111-1111-4111-8111-111111111111'

describe('createSlug', () => {
  it('quita tildes y signos', () => {
    expect(createSlug('Silvia Alarcón NSD', UUID)).toBe('silvia-alarcon-nsd-111111')
  })
  it('sirve aunque el nombre no tenga letras latinas o sea muy largo', () => {
    expect(createSlug('💄', UUID)).toBe('catalogo-111111')
    expect(createSlug('a'.repeat(80), UUID)).toMatch(/^[a-z0-9-]{6,60}$/)
  })
})

describe('requestSchema', () => {
  const base = { requestId: UUID, name: 'Ana', phone: '300 123 4567', note: '', items: [{ id: UUID, quantity: 1 }], total: 1000, website: '' }
  it('acepta una solicitud normal', () => {
    expect(requestSchema.safeParse(base).success).toBe(true)
  })
  it('rechaza teléfonos incompletos, cantidades raras y formularios llenados por programas', () => {
    expect(requestSchema.safeParse({ ...base, phone: '300' }).success).toBe(false)
    expect(requestSchema.safeParse({ ...base, items: [{ id: UUID, quantity: 1.5 }] }).success).toBe(false)
    expect(requestSchema.safeParse({ ...base, website: 'x' }).success).toBe(false)
  })
})

it('requestMessage resume lo pedido', () => {
  const text = requestMessage({ clientName: 'Ana ', number: '0007', currency: 'COP', lines: [{ name: 'Labial', quantity: 2, price: 1000 }] })
  expect(text).toContain('soy Ana. Te envié la solicitud 0007')
  expect(text).toContain('• 2 × Labial')
})
