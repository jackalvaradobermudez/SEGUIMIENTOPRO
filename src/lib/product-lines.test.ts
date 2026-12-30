import { describe, expect, it } from 'vitest'
import { groupLines, splitOption } from './product-lines'

const items = (...names: (string | [string, string])[]) =>
  names.map((n, i) => ({ id: String(i), name: typeof n === 'string' ? n : n[0], sku: typeof n === 'string' ? null : n[1] }))
const option = (name: string) => splitOption(name)?.option

describe('splitOption', () => {
  it('separa la línea y el tono', () => {
    expect(splitOption('Base TimeWise 3D Mate Beige C 220')).toEqual({ title: 'Base TimeWise 3D Mate', kind: 'tono', option: 'Beige C 220' })
    expect(splitOption('Base de Maquillaje TimeWise 3D Luminoso Light 5')?.title).toBe('Base TimeWise 3D Luminosa')
    expect(splitOption('Loción Corporal Mary Kay con aroma Berry & Vainilla')).toMatchObject({ kind: 'aroma', option: 'Berry & Vainilla' })
    expect(splitOption('Set Básico TimeWise® Normal a Seca')).toMatchObject({ kind: 'tipo de piel', option: 'Normal a Seca' })
  })

  it('no mezcla las bases sin acabado indicado con las mate', () => {
    expect(splitOption('Base de Maquillaje TimeWise 3D Medium 6')?.title).toBe('Base TimeWise 3D')
  })

  it('limpia repeticiones, mayúsculas y el acabado', () => {
    expect(option('Rubor Compacto Mary Kay Chromafusion Rosy Nude ROSY NUDE')).toBe('Rosy Nude')
    expect(option('Delineador para Ojos a Prueba de Agua Mary Kay Black BLACK')).toBe('Black')
    expect(option('Sombra para ojos en barra At Play COPPER DAZE')).toBe('Copper Daze')
    expect(option('Labial En Gel Semi-Mate Mary Kay Midnight Red Semi-matte')).toBe('Midnight Red')
    expect(option('Dúo de Sombras Mary Kay At Play Totally Taupe Mate')).toBe('Totally Taupe Mate')
    expect(option('Dúos de Sombras Mary Kay At Play Edición Especial Rosy Plum')).toBe('Rosy Plum')
  })

  it('deja sueltos los productos sin tonos', () => {
    expect(splitOption('Agua Micelar')).toBeNull()
    expect(splitOption('Base para Maquillaje FPS 15 Mary Kay')).toBeNull()
    expect(splitOption('Mary Kay Corrector Iluminador Para Ojos Light Peach')).toBeNull()
  })
})

describe('groupLines', () => {
  it('junta los tonos en su primera posición y los ordena por número', () => {
    const lines = groupLines(items('Matte 3D Foundation MEDIUM 10', 'Agua Micelar', 'Matte 3D Foundation MEDIUM 2 (Mate)'))
    expect(lines.map((l) => l.title)).toEqual(['Matte 3D Foundation', 'Agua Micelar'])
    expect(lines[0].options.map((o) => o.label)).toEqual(['Medium 2', 'Medium 10'])
  })

  it('con una sola opción muestra el nombre completo', () => {
    expect(groupLines(items('Labial Mate Mary Kay Red Roma'))[0]).toMatchObject({ title: 'Labial Mate Mary Kay Red Roma', kind: null })
  })

  it('distingue por SKU dos fichas con la misma opción', () => {
    const [line] = groupLines(
      items(['Limpiador Facial 4 en 1 TimeWise Combinada a Grasa', '10254231'], ['Limpiador Facial 4 en 1 TimeWise® Combinada a Grasa', '10217404']),
    )
    expect(line.options.map((o) => o.label)).toEqual(['Combinada a Grasa (10217404)', 'Combinada a Grasa (10254231)'])
  })
})
