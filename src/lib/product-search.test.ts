import { describe, expect, it } from 'vitest'
import { highlightMatches, searchProducts } from './product-search'

const products = [
  { name: 'Base TimeWise 3D Luminosa Beige C 130', sku: null, category: 'Maquillaje' },
  { name: 'Base TimeWise 3D Mate Ivory W 150', sku: '10099964', category: 'Maquillaje' },
  { name: 'Pestanina Lash Intensity Black', sku: '10256427', category: 'Maquillaje' },
  { name: 'Cepillo para Pestañina Desechable (15 Unidades)', sku: '10003370', category: 'Accesorios' },
  { name: 'Locion Corporal con Aroma Mary Kay Lavanda y Coco', sku: '10222710', category: 'Cuidado del Cuerpo' },
  { name: 'Labial Gel Semi-Shine Mary Kay Scarlet Red Shine', sku: '10094638', category: 'Maquillaje' },
  { name: 'Labial Mate Mary Kay Red Roma', sku: '10114292', category: 'Maquillaje' },
  { name: 'Crema Efecto Reductor', sku: null, category: 'Cuidado de la Piel' },
  { name: 'Hello Brilliant Eau de Toilette', sku: '10255522', category: 'Fragancias' },
  { name: 'Protector Solar FPS 50+', sku: '10237288', category: 'Cuidado de la Piel' },
]
const find = (query: string) => searchProducts(products, query).map((product) => product.name)

describe('searchProducts', () => {
  it('sin búsqueda devuelve todo en el mismo orden', () => {
    expect(searchProducts(products, '  ')).toEqual(products)
  })

  it('encuentra las palabras separadas y en cualquier orden', () => {
    expect(find('base beige')).toEqual(['Base TimeWise 3D Luminosa Beige C 130'])
    expect(find('beige base')).toEqual(['Base TimeWise 3D Luminosa Beige C 130'])
  })

  it('ignora tildes y la ñ en los dos sentidos', () => {
    expect(find('loción')).toHaveLength(1)
    expect(find('pestañina')).toHaveLength(2)
    expect(find('pestanina')).toHaveLength(2)
  })

  it('entiende sinónimos y colores en español', () => {
    expect(find('rímel')).toHaveLength(2)
    expect(find('labial rojo')).toEqual([
      'Labial Gel Semi-Shine Mary Kay Scarlet Red Shine',
      'Labial Mate Mary Kay Red Roma',
    ])
    expect(find('perfumes')).toEqual(['Hello Brilliant Eau de Toilette'])
    expect(find('labial roja')).toHaveLength(2)
    expect(find('bloqueador')).toEqual(['Protector Solar FPS 50+'])
  })

  it('pone primero el producto cuyo nombre empieza por lo buscado', () => {
    expect(find('pestañina')[0]).toBe('Pestanina Lash Intensity Black')
  })

  it('un color no coincide con el comienzo de otra palabra', () => {
    expect(find('rojo')).not.toContain('Crema Efecto Reductor')
  })

  it('acepta plurales, palabras de enlace y SKU', () => {
    expect(find('labiales')).toHaveLength(2)
    expect(find('loción de lavanda')).toHaveLength(1)
    expect(find('1022271')).toEqual(['Locion Corporal con Aroma Mary Kay Lavanda y Coco'])
  })

  it('perdona una letra solo si nada coincide', () => {
    expect(find('labail mate')).toEqual(['Labial Mate Mary Kay Red Roma'])
    expect(find('locon')).toHaveLength(1)
    expect(find('zapatos')).toEqual([])
  })

  it('entiende palabras pegadas que en el nombre van separadas', () => {
    expect(find('base c130')).toEqual(['Base TimeWise 3D Luminosa Beige C 130'])
    expect(find('semishine')).toEqual(['Labial Gel Semi-Shine Mary Kay Scarlet Red Shine'])
  })

  it('encuentra el código de la caja, que es el SKU sin el 10 inicial', () => {
    expect(find('114292')).toEqual(['Labial Mate Mary Kay Red Roma'])
  })

  it('si nada coincide, busca dentro de las palabras y perdona errores a medio escribir', () => {
    expect(find('wise')).toHaveLength(2)
    expect(find('lumimo')).toEqual(['Base TimeWise 3D Luminosa Beige C 130'])
  })

  it('con tres palabras o más, una que sobra no deja la lista vacía', () => {
    expect(find('labial mate roma cremoso')).toEqual(['Labial Mate Mary Kay Red Roma'])
    expect(find('zapatos rojos')).toEqual([])
  })
})

describe('highlightMatches', () => {
  const marks = (text: string, query: string) =>
    highlightMatches(text, query)
      .filter((part) => part.match)
      .map((part) => part.text)

  it('no pierde ni cambia el texto', () => {
    const text = 'Cepillo para Pestañina (15 Unidades)'
    expect(highlightMatches(text, 'pestan 15').map((p) => p.text).join('')).toBe(text)
    expect(marks(text, '')).toEqual([])
  })

  it('resalta lo escrito sin importar tildes, orden ni mayúsculas', () => {
    expect(marks('Cepillo para Pestañina', 'pestan cep')).toEqual(['Cep', 'Pestañ'])
    expect(marks('Loción de Lavanda', 'locion')).toEqual(['Loción'])
  })

  it('resalta sinónimos, errores, códigos y palabras pegadas', () => {
    expect(marks('Labial Scarlet Red', 'rojo')).toEqual(['Scarlet', 'Red'])
    expect(marks('Labial Mate', 'labail')).toEqual(['Labial'])
    expect(marks('10114292', '114292')).toEqual(['114292'])
    expect(marks('Beige C 130', 'c13')).toEqual(['C', '13'])
    expect(marks('Base TimeWise', 'wise')).toEqual(['Wise'])
  })

  it('no resalta palabras de enlace', () => {
    expect(marks('Crema de Manos', 'crema de manos')).toEqual(['Crema', 'Manos'])
  })
})
