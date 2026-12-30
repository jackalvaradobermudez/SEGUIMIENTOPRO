import { describe, expect, it } from 'vitest'
import { compareList, type ListCatalogRow } from './price-list'
import { mergePages, parsePricePage, type PdfText } from './price-list-pdf'

const at = (x: number, y: number, text: string): PdfText => ({ x, y, text, width: text.length * 8 })

/** Una fila de la página: tres columnas, una con tono y otra en oferta. */
const PAGE: PdfText[] = [
  at(58, 100, 'Inicio / Explorar / Maquillaje / Mejillas'),
  at(298, 200, 'Cantidad'),
  at(82, 640, 'GLAZED (1)'),
  at(298, 600, 'Brocha para Rubor Mary Kay®'),
  at(298, 640, 'SKU: 10122321'),
  at(298, 690, '$ 49.500'),
  at(298, 712, 'Puntos: 22'),
  at(654, 560, '¡Edición Limitada!'),
  at(654, 580, 'Dúos de Sombras Mary Kay At'),
  at(654, 612, 'Play® Edición Especial'),
  at(719, 640, 'Dreamy Mauve'),
  at(719, 660, 'SKU: 10189887'),
  at(654, 690, '$ 34.900'),
  at(654, 712, 'Puntos: 19'),
  at(1011, 580, 'Comparte Una Piel Renovada 30%'),
  at(1011, 612, 'OFF'),
  at(1011, 640, 'SKU: 10255563'),
  at(1011, 690, '$ 160.900 $ 112.600'),
]

describe('parsePricePage', () => {
  it('lee cada ficha en su columna y toma el precio de lista, no el de oferta', () => {
    expect(parsePricePage(PAGE)).toEqual({
      unreadable: [],
      products: [
        { sku: '10122321', name: 'Brocha para Rubor Mary Kay®', category: 'Maquillaje', price: 49500, points: 22 },
        { sku: '10255563', name: 'Comparte Una Piel Renovada', category: 'Maquillaje', price: 160900, points: null },
        {
          sku: '10189887',
          name: 'Dúos de Sombras Mary Kay At Play® Edición Especial Dreamy Mauve',
          category: 'Maquillaje',
          price: 34900,
          points: 19,
        },
      ],
    })
  })

  it('avisa de un SKU sin precio en vez de inventarlo', () => {
    expect(parsePricePage([at(298, 640, 'SKU: 1'), at(1011, 690, '$ 5.000')])).toEqual({ products: [], unreadable: ['1'] })
  })
})

describe('mergePages', () => {
  const product = { sku: '1', name: 'A', category: null, price: 100, points: null }

  it('cuenta una vez lo repetido y completa lo que falte', () => {
    const merged = mergePages([
      { products: [product], unreadable: ['1', '2'] },
      { products: [{ ...product, category: 'Fragancias', points: 5 }], unreadable: [] },
    ])
    expect(merged).toEqual({ products: [{ ...product, category: 'Fragancias', points: 5 }], conflicts: [], unreadable: ['2'] })
  })

  it('aparta un producto con dos precios distintos', () => {
    const merged = mergePages([{ products: [product, { ...product, price: 200 }], unreadable: [] }])
    expect(merged).toEqual({ products: [], conflicts: ['1'], unreadable: [] })
  })
})

describe('compareList', () => {
  const row = (sku: string | null, extra: Partial<ListCatalogRow> = {}): ListCatalogRow => ({
    id: `id-${sku}`,
    sku,
    name: `Producto ${sku}`,
    default_price: 100,
    points: 10,
    is_current: true,
    ...extra,
  })
  const listed = (sku: string, price = 100, points: number | null = 10) => ({ sku, name: 'x', category: null, price, points })

  it('separa lo que cambia, entra, vuelve, sale y sigue igual', () => {
    const result = compareList(
      [row('igual'), row('sube'), row('vuelve', { is_current: false }), row('sale'), row(null), row('viejo', { is_current: false })],
      [listed('igual'), listed('sube', 140), listed('vuelve'), listed('nuevo')],
    )
    expect(result.updates).toMatchObject([{ sku: 'sube', oldPrice: 100, price: 140, isBig: true }])
    expect(result.added.map((p) => p.sku)).toEqual(['nuevo'])
    expect(result.back.map((r) => r.sku)).toEqual(['vuelve'])
    expect(result.left.map((r) => r.sku)).toEqual(['sale'])
    expect(result.same).toBe(2)
  })

  it('no saca de la lista lo que apareció con un precio dudoso', () => {
    expect(compareList([row('a'), row('b')], [], ['a']).left.map((r) => r.sku)).toEqual(['b'])
  })

  it('no borra los puntos si la lista no los trae, y sí los completa', () => {
    expect(compareList([row('a')], [listed('a', 100, null)]).updates).toEqual([])
    expect(compareList([row('a', { points: null })], [listed('a')]).updates).toMatchObject([{ oldPoints: null, points: 10, isBig: false }])
  })
})
