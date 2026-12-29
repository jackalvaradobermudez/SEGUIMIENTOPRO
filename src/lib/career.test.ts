import { describe, expect, it } from 'vitest'
import { findProgram, getActivityStatus, isOfficialPeriod, officialPeriod, planRankChange, summarizeOrderMonths } from './career'
import { calendarQuarterStart, quarterEnd } from './points'
import { careerSchema } from './validations/career'

const code = (last: string | null, today: string, joined: string | null = null) => {
  const status = getActivityStatus(last, joined, today)
  return 'code' in status ? status.code : status.kind
}

describe('getActivityStatus', () => {
  it('recorre todos los estatus por mes calendario', () => {
    const days = ['2026-01-31', '2026-02-01', '2026-03-31', '2026-04-01', '2026-05-10', '2026-06-10', '2026-07-01',
      '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01', '2027-01-31', '2027-02-01']
    expect(days.map((day) => code('2026-01-31', day))).toEqual(
      ['A1', 'A2', 'A3', 'P1', 'P2', 'P3', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'deactivated'],
    )
  })

  it('dice hasta cuándo sigue activa, cuándo pierde sus inicios y cuándo se desactiva', () => {
    expect(getActivityStatus('2026-12-05', null, '2026-12-29')).toEqual({ kind: 'active', code: 'A1', changesAfter: '2027-02-28' })
    expect(getActivityStatus('2026-08-05', null, '2026-12-29')).toEqual({ kind: 'trial', code: 'P2', changesAfter: '2027-02-28' })
    expect(getActivityStatus('2026-06-05', null, '2026-12-29')).toEqual({ kind: 'trial', code: 'T1', changesAfter: '2026-12-31' })
    expect(getActivityStatus('2026-05-05', null, '2026-12-29')).toEqual({ kind: 'inactive', code: 'T2', changesAfter: '2027-05-31' })
  })

  it('sin pedidos usa la fecha de inicio, y si no alcanza lo deja sin definir', () => {
    expect(code(null, '2027-01-02', '2026-12-31')).toBe('N2')
    expect(code(null, '2027-02-02', '2026-12-31')).toBe('N3')
    expect(code(null, '2027-03-02', '2026-12-31')).toBe('unknown')
    expect(code(null, '2026-12-29')).toBe('unknown')
    expect(code('2026-12-02', '2026-12-29', '2026-12-01')).toBe('A1')
  })
})

describe('summarizeOrderMonths', () => {
  const order = (order_date: string, points: number, missing_points_items = 0) => ({ order_date, points, missing_points_items })

  it('suma los pedidos del mismo mes, pero no los de meses distintos', () => {
    const orders = [order('2026-12-20', 100), order('2026-11-30', 150), order('2026-11-02', 150), order('2026-10-05', 299)]
    expect(summarizeOrderMonths(orders, 300, '2026-12-29')).toEqual({
      lastActiveOn: '2026-11-30',
      unclearDates: [],
      pointsThisMonth: 100,
    })
  })

  it('avisa del mes que no llega y tiene productos sin puntos', () => {
    const orders = [order('2026-12-20', 0, 2), order('2026-11-02', 300, 1)]
    expect(summarizeOrderMonths(orders, 300, '2026-12-29')).toMatchObject({ lastActiveOn: '2026-11-02', unclearDates: ['2026-12-20'] })
  })
})

describe('planRankChange', () => {
  const history = [
    { id: 'b', rank: 'Directora', since: '2026-03-01' },
    { id: 'a', rank: 'Consultora', since: '2024-01-01' },
  ]
  it('distingue ascenso, corrección y fecha imposible', () => {
    expect(planRankChange([], 'Consultora', '2024-01-01')).toEqual({ type: 'insert' })
    expect(planRankChange(history, 'Directora', '2026-03-01')).toEqual({ type: 'none' })
    expect(planRankChange(history, 'Senior', '2026-09-01')).toEqual({ type: 'insert' })
    expect(planRankChange(history, 'Senior', '2026-03-01')).toEqual({ type: 'update', id: 'b' })
    expect(planRankChange(history, 'Directora', '2026-02-01')).toEqual({ type: 'update', id: 'b' })
    expect(planRankChange(history, 'Directora', '2023-12-01')).toEqual({ type: 'too_early', after: '2024-01-01' })
    expect(planRankChange(history, 'Senior', '2025-01-01')).toEqual({ type: 'too_early', after: '2026-03-01' })
  })
})

describe('programa y formulario', () => {
  it('solo aplica las reglas de Colombia a Colombia', () => {
    expect(findProgram('Mary Kay', 'CO')?.activeOrderPoints).toBe(300)
    expect(findProgram('Mary Kay', 'MX')).toBeNull()
    expect(findProgram('Otra', 'CO')).toBeNull()
  })

  it('pide la fecha cuando hay rango y deja vacío lo que no se conoce', () => {
    const month = { national_area: '', order_minimums: { 30: '' }, circle_months: '', circle_until: '' }
    const base = { ...month, company: 'Mary Kay', country: 'CO', rank: '', since: '', joined_on: '', last_active_order_on: '', active_order_points: '' }
    expect(careerSchema.parse(base)).toMatchObject({ joined_on: null, last_active_order_on: null, active_order_points: null })
    expect(careerSchema.safeParse({ ...base, rank: 'Consultora' }).success).toBe(false)
    expect(careerSchema.safeParse({ ...base, active_order_points: '0' }).success).toBe(false)
  })

  it('reconoce el trimestre oficial y cualquier cambio en él', () => {
    const official = officialPeriod(findProgram('Mary Kay', 'CO')!, '2026-12-29')
    expect(official).toMatchObject({ starts_on: '2026-10-01', ends_on: '2026-12-31' })
    expect(official.levels.map((l) => l.points)).toEqual([3600, 4800, 6000, 7200])
    expect(isOfficialPeriod(official, { ...official, levels: official.levels.toReversed() })).toBe(true)
    expect(isOfficialPeriod(official, { ...official, starts_on: '2026-12-16' })).toBe(false)
    expect(isOfficialPeriod(official, { ...official, levels: official.levels.slice(1) })).toBe(false)
  })

  it('el trimestre calendario va de octubre a diciembre', () => {
    const start = calendarQuarterStart('2026-12-29')
    expect([start, quarterEnd(start)]).toEqual(['2026-10-01', '2026-12-31'])
    expect(calendarQuarterStart('2027-01-01')).toBe('2027-01-01')
  })
})
