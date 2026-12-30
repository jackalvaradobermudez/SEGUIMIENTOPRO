import { describe, expect, it } from 'vitest'
import { createScanGate, findByCode, normalizeCode } from './barcodes'

describe('normalizeCode', () => {
  it('trata el UPC y su EAN como el mismo código', () => {
    expect(normalizeCode('036000291452')).toBe('0036000291452')
    expect(normalizeCode('0036000291452')).toBe('0036000291452')
  })
  it('rechaza lo que no es un código', () => {
    expect(normalizeCode('https://marykay.com')).toBeNull()
    expect(normalizeCode('12')).toBeNull()
  })
})

describe('findByCode', () => {
  const items = [
    { name: 'A', sku: '10122321', ids: ['cat-a', 'prod-a'] },
    { name: 'B', sku: null, ids: ['cat-b', null] },
  ]
  it('prefiere el enlace del negocio al SKU', () => {
    const links = [{ code: '10122321', product_id: null, catalog_product_id: 'cat-b' }]
    expect(findByCode('10122321', links, items)?.name).toBe('B')
  })
  it('reconoce el SKU aunque no esté enlazado', () => {
    expect(findByCode('0010122321', [], items)?.name).toBe('A')
  })
  it('no encuentra un código nuevo ni confunde productos sin SKU', () => {
    expect(findByCode('7701234567890', [], items)).toBeNull()
    expect(findByCode('0000', [], items)).toBeNull()
  })
})

describe('createScanGate', () => {
  it('cuenta una vez mientras el empaque sigue a la vista', () => {
    const accept = createScanGate()
    const reads = [0, 100, 200, 1300, 2400].map((t) => accept('A', t))
    expect(reads).toEqual([false, true, false, false, false])
  })
  it('vuelve a contar cuando sale y regresa', () => {
    const accept = createScanGate()
    expect([0, 100, 2000, 2100].map((t) => accept('A', t))).toEqual([false, true, false, true])
  })
  it('ignora una lectura suelta distinta', () => {
    const accept = createScanGate()
    expect(accept('A', 0)).toBe(false)
    expect(accept('A', 100)).toBe(true)
    expect(accept('X', 200)).toBe(false)
    expect(accept('A', 300)).toBe(false)
  })
})
