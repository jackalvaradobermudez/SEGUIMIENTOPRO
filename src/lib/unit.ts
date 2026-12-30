import { getActivityStatus, monthEnd, summarizeOrderMonths, type ActivityStatus, type Program } from '@/lib/career'

/** Lo que la consultora lee y acepta. Se guarda con su permiso: cambiarlo no altera los anteriores. */
export const SHARED_WITH_LEADER = [
  'Tus puntos en pedidos de cada mes, también los anteriores',
  'Tu estatus de actividad (A1, P1…)',
  'Tu fecha de inicio y tu último mes activo, si los escribiste en tu perfil',
]
export const NEVER_SHARED = 'No verá tus clientes, ventas, cobros, productos, ganancias ni datos de contacto.'

export const unitConsentText = (leaderName: string) =>
  `Autorizo a ${leaderName} a ver en SeguimientoPro: ${SHARED_WITH_LEADER.join('; ')}. ${NEVER_SHARED} Puedo retirar este permiso cuando quiera.`

export type UnitMember = {
  id: string
  name: string
  joined_on: string | null
  last_active_on: string | null
  invite_token: string
  /** Puntos que escribió la directora, por mes (YYYY-MM-01). */
  months: { month: string; points: number }[]
}

export type UnitActivity = {
  member_id: string
  joined_on: string | null
  last_active_on: string | null
  months: unknown
}

export type UnitRow = {
  id: string
  name: string
  joinedOn: string | null
  lastActiveOn: string | null
  inviteToken: string
  /** La consultora aceptó compartir su actividad. */
  isSharing: boolean
  points: number
  /** De dónde salen los puntos del mes; null si nadie los ha escrito. */
  source: 'shared' | 'manual' | null
  /** Tiene pedidos con productos sin puntos: podría sumar más. */
  hasMissingPoints: boolean
  status: ActivityStatus | null
  /** Baja de estatus al terminar el mes si no llega al mínimo. */
  isAtRisk: boolean
}

type SharedMonth = { month: string; points: number; missing: boolean }

/** Primer mes que hace falta para conocer cualquier estatus: con 13 meses sin pedir, el número se desactiva. */
export const unitHistoryStart = (month: string) => `${monthEnd(`${month}-01`, -13).slice(0, 7)}-01`

/** Mes pedido en la dirección, o el actual si no sirve o es futuro. */
export function parseUnitMonth(value: unknown, today: string): string {
  const current = today.slice(0, 7)
  return typeof value === 'string' && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value) && value <= current ? value : current
}

/** Una fila por integrante, con lo que se sabía al cierre de `month` (YYYY-MM). Primero quienes van a bajar de estatus. */
export function buildUnitRows(
  members: UnitMember[],
  activity: UnitActivity[],
  program: Program | null,
  month: string,
  today: string,
): UnitRow[] {
  const lastDay = monthEnd(`${month}-01`, 0)
  const asOf = lastDay < today ? lastDay : today
  const known = (date: string | null) => (date && date <= lastDay ? date : null)

  const rows = members.map((member): UnitRow => {
    const shared = activity.find((a) => a.member_id === member.id)
    const sharedMonths = (Array.isArray(shared?.months) ? shared.months : []) as SharedMonth[]
    const sharedKeys = new Set(sharedMonths.map((m) => m.month))
    // Sus pedidos registrados mandan; lo escrito a mano llena los meses que ella no registró.
    const months = [
      ...sharedMonths.map((m) => ({ ...m, source: 'shared' as const })),
      ...member.months.filter((m) => !sharedKeys.has(m.month)).map((m) => ({ ...m, missing: false, source: 'manual' as const })),
    ].filter((m) => m.month <= lastDay)
    const current = months.find((m) => m.month.slice(0, 7) === month)

    let status: ActivityStatus | null = null
    if (program) {
      const { lastActiveOn } = summarizeOrderMonths(
        months.map((m) => ({ order_date: m.month, points: m.points, missing_points_items: m.missing ? 1 : 0 })),
        program.activeOrderPoints,
        asOf,
      )
      const lastOrderOn =
        [lastActiveOn, known(member.last_active_on), known(shared?.last_active_on ?? null)]
          .filter((d) => d != null)
          .sort()
          .at(-1) ?? null
      status = getActivityStatus(lastOrderOn, known(shared?.joined_on ?? member.joined_on), asOf)
    }

    return {
      id: member.id,
      name: member.name,
      joinedOn: member.joined_on,
      lastActiveOn: member.last_active_on,
      inviteToken: member.invite_token,
      isSharing: !!shared,
      points: Number(current?.points ?? 0),
      source: current?.source ?? null,
      hasMissingPoints: current?.missing ?? false,
      status,
      isAtRisk: !!status && 'code' in status && status.kind !== 'new' && status.changesAfter === lastDay,
    }
  })

  return rows.sort((a, b) => Number(b.isAtRisk) - Number(a.isAtRisk) || a.name.localeCompare(b.name, 'es'))
}

export function summarizeUnit(rows: UnitRow[], ownPoints: number) {
  return {
    points: rows.reduce((sum, row) => sum + row.points, ownPoints),
    active: rows.filter((row) => row.status?.kind === 'active').length,
    atRisk: rows.filter((row) => row.isAtRisk).length,
    withoutData: rows.filter((row) => row.source === null).length,
  }
}
