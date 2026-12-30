import { describe, expect, it } from 'vitest'
import { formatCartLines, matchCartLines, parseCart, parseCartLines } from './catalog-cart'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'

describe('parseCart', () => {
  it('lee la selección guardada y descarta lo inválido', () => {
    expect(parseCart(JSON.stringify({ [A]: 2, [B]: -1, otro: 3 }))).toEqual({ [A]: 2 })
    expect(parseCart('')).toEqual({})
    expect(parseCart('[1]')).toEqual({})
    expect(parseCart('{mal')).toEqual({})
  })
})

describe('parseCartLines', () => {
  it('lee lo que escribe formatCartLines', () => {
    const lines = [{ productId: A, quantity: 2 }, { productId: B, quantity: 10 }]
    expect(parseCartLines(formatCartLines(lines))).toEqual(lines)
  })
  it('suma repetidos y descarta lo inválido', () => {
    expect(parseCartLines(`${A}:1,${A}:2,${B}:0,x:4,${B}`)).toEqual([{ productId: A, quantity: 3 }])
    expect(parseCartLines(undefined)).toEqual([])
    expect(parseCartLines([A, B])).toEqual([])
  })
})

it('matchCartLines cuenta los productos que ya no están', () => {
  const result = matchCartLines([{ productId: A, quantity: 2 }, { productId: B, quantity: 1 }], [{ id: A }])
  expect(result).toEqual({ found: [{ product: { id: A }, quantity: 2 }], missing: 1 })
})
