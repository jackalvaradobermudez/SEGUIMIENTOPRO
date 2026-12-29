export type Rank = { name: string; requirement?: string }
export type Program = { company: string; country: string; activeOrderPoints: number; ranks: Rank[] }

/**
 * Reglas por compañía y país. Solo entra lo que la compañía publica.
 * Mary Kay Colombia: página "Tu Carrera Mary Kay" de EnContacto, consultada en diciembre de 2026.
 */
export const PROGRAMS: Program[] = [
  {
    company: 'Mary Kay',
    country: 'CO',
    activeOrderPoints: 300,
    ranks: [
      { name: 'Consultora de Ventas Independiente' },
      { name: 'Futura Directora de Ventas Independiente' },
      {
        name: 'Directora de Ventas Independiente',
        requirement: 'Mínimo 10.000 puntos de unidad al mes y 20 integrantes de unidad activas (A1, A2 o A3).',
      },
      {
        name: 'Directora Senior de Ventas Independiente',
        requirement: 'Debutar y mantener de 1 a 4 Directoras de Ventas descendientes de tu unidad.',
      },
      {
        name: 'Directora Ejecutiva de Ventas Independiente',
        requirement: 'Debutar y mantener 5 Directoras de Ventas descendientes de tu unidad.',
      },
      {
        name: 'Directora Ejecutiva Elite de Ventas Independiente',
        requirement: 'Debutar y mantener 8 o más Directoras de Ventas descendientes de tu unidad.',
      },
      { name: 'Directora Nacional de Ventas Independiente' },
      { name: 'Directora Nacional Senior de Ventas Independiente' },
    ],
  },
]

export const COUNTRIES = [
  { code: 'CO', name: 'Colombia' },
  { code: 'AR', name: 'Argentina' },
  { code: 'BR', name: 'Brasil' },
  { code: 'CL', name: 'Chile' },
  { code: 'EC', name: 'Ecuador' },
  { code: 'ES', name: 'España' },
  { code: 'US', name: 'Estados Unidos' },
  { code: 'MX', name: 'México' },
  { code: 'PE', name: 'Perú' },
]

export const findProgram = (company: string | null, country: string | null) =>
  PROGRAMS.find((p) => p.company === company && p.country === country) ?? null

export type RankEntry = { id: string; rank: string; since: string }

/** Qué hacer con el historial (del más reciente al más antiguo) al guardar un rango. */
export function planRankChange(history: RankEntry[], rank: string, since: string) {
  const [current, previous] = history
  if (!current) return { type: 'insert' as const }
  if (rank === current.rank) {
    if (since === current.since) return { type: 'none' as const }
    // Mismo rango: se corrige la fecha, sin pasar por encima del anterior.
    if (previous && since <= previous.since) return { type: 'too_early' as const, after: previous.since }
    return { type: 'update' as const, id: current.id }
  }
  // Otro rango con la misma fecha es una corrección, no un ascenso.
  if (since === current.since) return { type: 'update' as const, id: current.id }
  if (since < current.since) return { type: 'too_early' as const, after: current.since }
  return { type: 'insert' as const }
}

const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1

/** Último día del mes que está `months` meses después del de `date`. */
function monthEnd(date: string, months: number): string {
  const index = monthIndex(date) + months
  return new Date(Date.UTC(Math.floor(index / 12), (index % 12) + 1, 0)).toISOString().slice(0, 10)
}

const ORDER_CODES = ['A1', 'A2', 'A3', 'P1', 'P2', 'P3', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

export type ActivityStatus =
  | { kind: 'new' | 'active' | 'trial' | 'inactive'; code: string; changesAfter: string }
  | { kind: 'deactivated' | 'unknown' }

/**
 * Estatus de actividad de Mary Kay Colombia, por meses calendario.
 * `changesAfter` es el último día antes del próximo cambio que importa:
 * activa → P1, en prueba y T1 → T2 (pierde inicios), T2 a T7 → número desactivado, nueva → siguiente mes.
 */
export function getActivityStatus(lastOrderOn: string | null, joinedOn: string | null, today: string): ActivityStatus {
  if (lastOrderOn) {
    const months = monthIndex(today) - monthIndex(lastOrderOn)
    const code = ORDER_CODES[months]
    if (!code) return { kind: 'deactivated' }
    if (months <= 2) return { kind: 'active', code, changesAfter: monthEnd(lastOrderOn, 2) }
    if (months <= 6) return { kind: 'trial', code, changesAfter: monthEnd(lastOrderOn, 6) }
    return { kind: 'inactive', code, changesAfter: monthEnd(lastOrderOn, 12) }
  }
  const months = joinedOn ? monthIndex(today) - monthIndex(joinedOn) : -1
  if (months >= 0 && months <= 2) return { kind: 'new', code: `N${months + 1}`, changesAfter: monthEnd(today, 0) }
  return { kind: 'unknown' }
}
