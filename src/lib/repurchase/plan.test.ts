import { describe, expect, it } from 'vitest'
import { estimateDuration } from './duration'
import { planRepurchases, repurchaseMessage, type Followup, type Purchase, type RepurchaseProduct } from './plan'

const product = (id: string, name: string, extra: Partial<RepurchaseProduct> = {}): RepurchaseProduct => ({
  id,
  name,
  category: 'Maquillaje',
  repurchaseDays: null,
  ...extra,
})
const buy = (date: string, productId = 'mascara', quantity = 1, clientId = 'ana'): Purchase => ({ clientId, productId, date, quantity })
const PRODUCTS = [
  product('mascara', 'Pestañina Lash Intensity Black'),
  product('red', 'Labial Mate Mary Kay Red Roma'),
  product('nude', 'Labial Mate Mary Kay Bellisimo Nude'),
]
const plan = (purchases: Purchase[], today: string, followups: Followup[] = [], products = PRODUCTS) =>
  planRepurchases({ purchases, products, followups, today })

describe('estimateDuration', () => {
  it.each([
    ['Pestañina Mary Kay At Play a Prueba de Agua', 'Maquillaje', 90],
    ['Base de Maquillaje TimeWise 3D Mate Light 5', 'Maquillaje', 90],
    ['Mary Kay At Play Base para Sombras con color Brownie', 'Maquillaje', 240],
    ['Sombras con Brillos para Ojos en Barra Mary Kay Edición Limitada Copper Nova Brillante', 'Maquillaje', 240],
    ['Mary Kay Corrector Iluminador Para Ojos Light Peach', 'Maquillaje', 120],
    ['Limpiador Matificante Mary Kay', 'Cuidado de la Piel', 60],
    ['Mascarilla Exfoliante para Labios con Karité Satin Lips', 'Cuidado de la Piel', 90],
    ['Set Básico TimeWise® Normal a Seca', 'Cuidado de la Piel', 75],
    ['Upscale Gentleman Eau de Parfum', 'Fragancias', 120],
    ['Brocha para Polvo Mary Kay', 'Maquillaje', null],
    ['Perfect Palette (vacía)', 'Maquillaje', null],
    ['Muestra Vitamina C+E X6 Unidades', 'Cuidado de la Piel', null],
    ['Dije Directora de Ventas', 'Accesorios', null],
    ['Base de madera', 'Muebles', null],
    ['Producto sin categoría', null, null],
  ])('%s', (name, category, days) => {
    expect(estimateDuration(name, category)).toBe(days)
  })
})

describe('planRepurchases', () => {
  it('avisa 7 días antes, no antes', () => {
    // 1 oct + 90 días = 30 dic
    expect(plan([buy('2026-10-01')], '2026-12-22').due).toEqual([])
    expect(plan([buy('2026-10-01')], '2026-12-22').upcoming).toHaveLength(1)
    const { due } = plan([buy('2026-10-01')], '2026-12-23')
    expect(due[0].items[0]).toMatchObject({ runsOut: '2026-12-30', basis: 'estimate', days: 90 })
  })

  it('dos unidades duran el doble y un producto viejo deja de avisar', () => {
    expect(plan([buy('2026-10-01', 'mascara', 2)], '2026-12-30').due).toEqual([])
    expect(plan([buy('2026-10-01')], '2027-03-30').due).toHaveLength(1)
    expect(plan([buy('2026-10-01')], '2027-03-31').due).toEqual([])
  })

  it('una compra nueva reinicia la cuenta, también con otro tono', () => {
    expect(plan([buy('2026-08-01', 'red'), buy('2026-11-20', 'nude')], '2026-12-01').due).toEqual([])
    const { due } = plan([buy('2026-04-01', 'red'), buy('2026-08-01', 'nude')], '2026-12-01')
    expect(due[0].items.map((i) => i.name)).toEqual(['Labial Mate Mary Kay Bellisimo Nude'])
  })

  it('aprende el ritmo de la clienta desde la tercera compra', () => {
    const two = [buy('2026-08-01'), buy('2026-10-01')]
    expect(plan(two, '2026-12-28').due[0].items[0].basis).toBe('estimate')
    const { due } = plan([buy('2026-06-01'), ...two], '2026-11-25')
    expect(due[0].items[0]).toMatchObject({ basis: 'client', days: 61, runsOut: '2026-12-01' })
  })

  it('compras seguidas cuentan como una sola', () => {
    const { upcoming, due } = plan([buy('2026-10-01'), buy('2026-10-08'), buy('2026-10-12')], '2026-12-28')
    expect([...upcoming, ...due]).toEqual([])
  })

  it('respeta la duración del producto y el 0', () => {
    const withDays = (repurchaseDays: number) => [product('mascara', 'Pestañina', { repurchaseDays })]
    expect(plan([buy('2026-12-01')], '2026-12-30', [], withDays(30)).due[0].items[0].basis).toBe('product')
    expect(plan([buy('2026-10-01')], '2026-12-30', [], withDays(0)).due).toEqual([])
  })

  it('lo enviado o descartado se oculta hasta la próxima compra; lo aplazado, hasta su fecha', () => {
    const key = plan([buy('2026-10-01')], '2026-12-30').due[0].items[0].key
    const done = (action: string, hiddenUntil: string | null = null, clientId = 'ana') => [{ clientId, action, keys: [key], hiddenUntil }]
    expect(plan([buy('2026-10-01')], '2026-12-30', done('sent')).due).toEqual([])
    expect(plan([buy('2026-10-01')], '2026-12-30', done('sent', null, 'otra')).due).toHaveLength(1)
    expect(plan([buy('2026-10-01'), buy('2027-01-05')], '2027-04-01', done('dismissed')).due).toHaveLength(1)
    expect(plan([buy('2026-10-01')], '2027-01-13', done('snoozed', '2027-01-14')).due).toEqual([])
    expect(plan([buy('2026-10-01')], '2027-01-14', done('snoozed', '2027-01-14')).due).toHaveLength(1)
  })

  it('junta los productos de una clienta', () => {
    const { due } = plan([buy('2026-10-01'), buy('2026-08-20', 'red'), buy('2026-10-01', 'mascara', 1, 'eva')], '2026-12-30')
    expect(due.map((r) => [r.clientId, r.items.length])).toEqual([['ana', 2], ['eva', 1]])
  })
})

describe('repurchaseMessage', () => {
  const base = { clientName: 'Ana María Ruiz', businessName: 'Rosa', optOutUrl: 'https://x/autorizar/1' }
  it('nombra el producto y siempre dice cómo dejar de recibirlo', () => {
    const one = repurchaseMessage({ ...base, items: [{ name: 'Pestañina' }] })
    expect(one).toContain('Hola, Ana. Te escribe Rosa.')
    expect(one).toContain('tu Pestañina ya debe estar por acabarse')
    expect(one).toContain(base.optOutUrl)
    expect(repurchaseMessage({ ...base, items: [{ name: 'A' }, { name: 'B' }] })).toContain('• A\n• B\n¿Cuáles te aparto?')
  })
})
