import { describe, expect, it } from 'vitest'
import { splitClients, splitProducts } from './import-duplicates'

const names = (rows: { name: string }[]) => rows.map((r) => r.name)

describe('splitProducts', () => {
  const file = [
    { name: 'Labial Rojo', sku: '10-210741', lot: 'A1' },
    { name: 'Labial Rojo', sku: '10-210741', lot: 'B2' },
    { name: 'Crema', sku: null, lot: null },
  ]
  it('no repite nada al importar dos veces el mismo archivo', () => {
    const first = splitProducts(file, [])
    expect(first.fresh).toHaveLength(3)
    expect(splitProducts(file, first.fresh)).toEqual({ fresh: [], repeated: file })
  })
  it('compara el SKU antes que el nombre', () => {
    expect(splitProducts([{ name: 'Labial', sku: '1' }], [{ name: 'Labial', sku: '2' }]).fresh).toHaveLength(1)
    expect(splitProducts([{ name: 'Otro nombre', sku: '10 21' }], [{ name: 'Labial', sku: '1021' }]).repeated).toHaveLength(1)
    expect(splitProducts([{ name: ' LÁPIZ  negro' }], [{ name: 'Lapiz Negro', sku: '3' }]).repeated).toHaveLength(1)
  })
  it('detecta repetidos dentro del archivo', () => {
    expect(names(splitProducts([{ name: 'Crema' }, { name: 'crema' }, { name: 'Tónico' }], []).fresh)).toEqual(['Crema', 'Tónico'])
  })
})

describe('splitClients', () => {
  const laura = { name: 'Laura Pérez', phone: '+57 300 123 4567', email: 'laura@test.co', id_number: '' }
  it('reconoce a la misma persona escrita distinto', () => {
    expect(splitClients([{ name: 'laura perez', phone: '3001234567' }], [laura]).repeated).toHaveLength(1)
    expect(splitClients([{ name: 'Laura Pérez' }], [laura]).repeated).toHaveLength(1)
    expect(splitClients([{ ...laura, phone: '3119999999' }], [laura]).repeated).toHaveLength(1)
  })
  it('conserva a dos personas con el mismo nombre o el mismo teléfono', () => {
    expect(splitClients([{ name: 'Laura Pérez', phone: '3119999999' }], [laura]).fresh).toHaveLength(1)
    expect(splitClients([{ name: 'Ana Pérez', phone: '3001234567' }], [laura]).fresh).toHaveLength(1)
    expect(splitClients([{ ...laura, id_number: '1' }], [{ ...laura, id_number: '2' }]).fresh).toHaveLength(1)
  })
})
