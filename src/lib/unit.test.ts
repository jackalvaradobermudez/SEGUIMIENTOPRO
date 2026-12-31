import { describe, expect, it } from 'vitest'
import { findProgram, leadsUnit } from './career'
import { buildUnitRows, parseUnitMonth, summarizeUnit, unitHistoryStart, type UnitMember } from './unit'
import { memberNamesSchema } from './validations/unit'

const program = findProgram('Mary Kay', 'CO')!
const member = (id: string, extra: Partial<UnitMember> = {}): UnitMember => ({
  id, name: id, joined_on: null, last_active_on: null, invite_token: id, months: [], ...extra,
})
const shared = (member_id: string, months: unknown, extra = {}) => ({
  member_id, months, joined_on: null, last_active_on: null, ...extra,
})

describe('buildUnitRows', () => {
  it('usa los pedidos de quien comparte y lo escrito a mano para el resto', () => {
    const rows = buildUnitRows(
      [
        member('ana', { months: [{ month: '2026-12-01', points: 50 }, { month: '2026-11-01', points: 400 }] }),
        member('bea', { months: [{ month: '2026-12-01', points: 310 }] }),
        member('eva'),
      ],
      [shared('ana', [{ month: '2026-12-01', points: 120, missing: true }])],
      program, '2026-12', '2026-12-30',
    )
    expect(rows.map((r) => [r.name, r.points, r.source, r.isSharing])).toEqual([
      ['ana', 120, 'shared', true], ['bea', 310, 'manual', false], ['eva', 0, null, false],
    ])
    // Noviembre no está en sus pedidos: vale lo que escribió la directora.
    expect(rows[0].status).toMatchObject({ code: 'A2' })
    expect(rows[0].hasMissingPoints).toBe(true)
    expect(summarizeUnit(rows, 1000)).toEqual({ points: 1430, active: 2, atRisk: 0, withoutData: 1 })
  })

  it('pone primero a quien baja de estatus al cerrar el mes', () => {
    const rows = buildUnitRows(
      [member('ana', { last_active_on: '2026-12-01' }), member('zoe', { last_active_on: '2026-10-01' }), member('nora', { joined_on: '2026-12-02' })],
      [], program, '2026-12', '2026-12-30',
    )
    expect(rows.map((r) => [r.name, r.isAtRisk])).toEqual([['zoe', true], ['ana', false], ['nora', false]])
    expect(rows[0].status).toMatchObject({ code: 'A3' })
  })

  it('un mes pasado se ve como cerró, sin lo que ocurrió después', () => {
    const [row] = buildUnitRows(
      [member('ana', { last_active_on: '2026-12-01', months: [{ month: '2026-09-01', points: 300 }, { month: '2026-12-01', points: 900 }] })],
      [], program, '2026-10', '2026-12-30',
    )
    expect(row).toMatchObject({ points: 0, source: null, status: { code: 'A2' } })
  })

  it('sin reglas de la compañía no inventa estatus', () => {
    expect(buildUnitRows([member('ana')], [], null, '2026-12', '2026-12-30')[0]).toMatchObject({ status: null, isAtRisk: false })
  })
})

it('solo acepta meses reales que no sean futuros', () => {
  expect(['2026-11', '2027-01', '2026-13', undefined, ['2026-11']].map((m) => parseUnitMonth(m, '2026-12-30'))).toEqual(
    ['2026-11', '2026-12', '2026-12', '2026-12', '2026-12'],
  )
})

it('pide historia suficiente para el último estatus', () => {
  expect(unitHistoryStart('2026-12')).toBe('2025-11-01')
})

it('reconoce los rangos con unidad', () => {
  expect(program.ranks.map((r) => leadsUnit(r.name))).toEqual([false, true, true, true, true, true, true, true])
  expect([leadsUnit('Directora Nacional'), leadsUnit(null), leadsUnit('Consultora')]).toEqual([true, false, false])
})

it('limpia la lista pegada: líneas vacías, espacios y nombres repetidos', () => {
  expect(memberNamesSchema.parse(' Ana  Gómez\n\nLuz\r\nluz\nEva')).toEqual(['Ana Gómez', 'Luz', 'Eva'])
  expect(memberNamesSchema.safeParse(' \n ').success).toBe(false)
})
