import { addDaysISO } from '@/lib/time'

export type Level = { name: string; points: number }

/**
 * Consultora Estrella de Mary Kay Colombia: puntos de Producción Personal en el trimestre.
 * Página "Programas Mary Kay" de EnContacto, guardada el 29 de diciembre de 2026.
 * Son el punto de partida del formulario: cada negocio los puede cambiar.
 */
export const REFERENCE_LEVELS: Level[] = [
  { name: 'Estrella Zafiro', points: 3600 },
  { name: 'Estrella Rubí', points: 4800 },
  { name: 'Estrella Diamante', points: 6000 },
  { name: 'Estrella Esmeralda', points: 7200 },
]

export const formatPoints = (points: number) =>
  new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(points)

export const formatUnits = (units: number) => `${formatPoints(units)} ${units === 1 ? 'unidad' : 'unidades'}`

/** Niveles guardados como JSON, de menor a mayor. Descarta lo que no tenga forma de nivel. */
export function parseLevels(value: unknown): Level[] {
  if (!Array.isArray(value)) return []
  return value
    .flatMap((level) => {
      const name = typeof level?.name === 'string' ? level.name : ''
      const points = Number(level?.points)
      return name && points > 0 ? [{ name, points }] : []
    })
    .sort((a, b) => a.points - b.points)
}

/** Último día de un trimestre que empieza en `start`: 16 de diciembre → 15 de marzo. */
export function quarterEnd(start: string): string {
  const [year, month, day] = start.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month + 3, 0)).getUTCDate()
  // Si ese día no existe tres meses después (30 de noviembre), el trimestre cierra con el mes.
  if (day > lastDay) return new Date(Date.UTC(year, month + 2, lastDay)).toISOString().slice(0, 10)
  return addDaysISO(new Date(Date.UTC(year, month + 2, day)).toISOString().slice(0, 10), -1)
}

/** Primer día del trimestre calendario de `today`: enero, abril, julio u octubre. */
export function calendarQuarterStart(today: string): string {
  const month = Math.floor((Number(today.slice(5, 7)) - 1) / 3) * 3 + 1
  return `${today.slice(0, 4)}-${String(month).padStart(2, '0')}-01`
}

const daysUntil = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000)

export type ProgressRow = {
  id: string | null
  starts_on: string | null
  ends_on: string | null
  levels: unknown
  goal_points: number | null
  is_confirmed: boolean | null
  ordered_points: number | null
  pending_points: number | null
  adjusted_points: number | null
  sold_points: number | null
  sold_items_without_points: number | null
}

/** Avance de un trimestre. Solo cuentan los pedidos recibidos y los puntos sumados a mano. */
export function summarizeQuarter(row: ProgressRow, today: string) {
  const levels = parseLevels(row.levels)
  const goal = Number(row.goal_points)
  const ordered = Number(row.ordered_points)
  const adjusted = Number(row.adjusted_points)
  const sold = Number(row.sold_points)
  const total = ordered + adjusted
  const missing = Math.max(goal - total, 0)
  const daysLeft = daysUntil(today, row.ends_on!)

  return {
    id: row.id!,
    startsOn: row.starts_on!,
    endsOn: row.ends_on!,
    levels,
    goal,
    goalName: levels.find((l) => l.points === goal)?.name ?? 'tu meta',
    isConfirmed: row.is_confirmed ?? false,
    isActive: row.starts_on! <= today && today <= row.ends_on!,
    ordered,
    adjusted,
    pending: Number(row.pending_points),
    sold,
    soldItemsWithoutPoints: Number(row.sold_items_without_points),
    unsold: Math.max(ordered - sold, 0),
    total,
    missing,
    percent: Math.min(Math.max((total / goal) * 100, 0), 100),
    daysLeft,
    /** Ritmo necesario. En la última semana no hay promedio: falta todo. */
    perWeek: daysLeft > 7 ? Math.ceil(missing / (daysLeft / 7)) : null,
    reached: levels.filter((l) => l.points <= total).at(-1)?.name ?? null,
  }
}

export type Quarter = ReturnType<typeof summarizeQuarter>
