import type { DiscountTier } from '@/lib/monthly'
import { calendarQuarterStart, quarterEnd, REFERENCE_LEVELS, type Level } from '@/lib/points'

export type Rank = { name: string; requirement?: string }
export type Program = {
  company: string
  country: string
  currency: string
  activeOrderPoints: number
  levels: Level[]
  ranks: Rank[]
  /** Descuento según el monto del mes a precio de catálogo, con impuestos. */
  discounts: DiscountTier[]
  /** Reconocimiento por meses seguidos con el primer descuento. */
  circle: { name: string; memberFrom: number; prizeMonths: number[] }
  /** Premio por cada tantos puntos en el mes. */
  monthlyPrize: { name: string; points: number }
  /** Lo que una unidad debe sumar al mes para que su directora mantenga el rango. */
  unit: { points: number; activeMembers: number }
}

/**
 * Reglas por compañía y país. Solo entra lo que la compañía publica.
 * Mary Kay Colombia: páginas "Tu Carrera Mary Kay" y "Programas Mary Kay" de EnContacto, de diciembre de 2026.
 * Sus trimestres son los del calendario.
 */
export const PROGRAMS: Program[] = [
  {
    company: 'Mary Kay',
    country: 'CO',
    currency: 'COP',
    activeOrderPoints: 300,
    levels: REFERENCE_LEVELS,
    discounts: [
      { percent: 30, minAmount: 645000 },
      { percent: 40, minAmount: 1110000 },
    ],
    circle: { name: 'Círculo Rosa', memberFrom: 3, prizeMonths: [3, 6, 9, 18, 24, 36] },
    monthlyPrize: { name: 'Disfruta el Éxito', points: 1200 },
    unit: { points: 10000, activeMembers: 20 },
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

/** Rangos con unidad propia o en camino a tenerla. Sirve también donde el rango se escribe a mano. */
export const leadsUnit = (rank: string | null | undefined) => /directora?\b/i.test(rank ?? '')

type Period = { starts_on: string; ends_on: string; levels: Level[] }

/** Trimestre oficial en el que cae `date`. */
export function officialPeriod(program: Program, date: string): Period {
  const start = calendarQuarterStart(date)
  return { starts_on: start, ends_on: quarterEnd(start), levels: program.levels }
}

/** Si unas fechas y unos niveles, en cualquier orden, son los oficiales. */
export function isOfficialPeriod(official: Period, period: Period): boolean {
  const key = (levels: Level[]) =>
    levels
      .map(({ name, points }) => `${Number(points)}:${name.trim()}`)
      .sort()
      .join('|')
  return (
    period.starts_on === official.starts_on &&
    period.ends_on === official.ends_on &&
    key(period.levels) === key(official.levels)
  )
}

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
export function monthEnd(date: string, months: number): string {
  const index = monthIndex(date) + months
  return new Date(Date.UTC(Math.floor(index / 12), (index % 12) + 1, 0)).toISOString().slice(0, 10)
}

type MonthOrder = { order_date: string | null; points: number | null; missing_points_items: number | null }

/** Suma los pedidos de cada mes: el mes cuenta como activo si entre todos llegan al mínimo. */
export function summarizeOrderMonths(orders: MonthOrder[], minPoints: number, today: string) {
  const months = new Map<string, { points: number; missing: boolean; lastDate: string }>()
  for (const { order_date, points, missing_points_items } of orders) {
    if (!order_date) continue
    const month = months.get(order_date.slice(0, 7)) ?? { points: 0, missing: false, lastDate: order_date }
    month.points += Number(points)
    month.missing ||= Number(missing_points_items) > 0
    if (order_date > month.lastDate) month.lastDate = order_date
    months.set(order_date.slice(0, 7), month)
  }
  const all = [...months.values()]
  return {
    /** Último pedido del mes activo más reciente. */
    lastActiveOn: all.filter((m) => m.points >= minPoints).map((m) => m.lastDate).sort().at(-1) ?? null,
    /** Meses que no llegan, pero tienen productos sin puntos: podrían contar. */
    unclearDates: all.filter((m) => m.points < minPoints && m.missing).map((m) => m.lastDate),
    pointsThisMonth: months.get(today.slice(0, 7))?.points ?? 0,
  }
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
