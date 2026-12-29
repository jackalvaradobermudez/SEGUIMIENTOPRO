/**
 * Utilidades de fecha respetando la zona horaria del negocio.
 * El servidor (Vercel) corre en UTC, así que "hoy"/"este mes" deben
 * calcularse en la zona del negocio (por defecto America/Bogota).
 */

function partsInZone(date: Date, timeZone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const map: Record<string, string> = {}
  for (const p of parts) map[p.type] = p.value
  return { year: Number(map.year), month: Number(map.month), day: Number(map.day) }
}

const pad2 = (n: number): string => String(n).padStart(2, '0')

/** Fecha de "hoy" en la zona horaria dada, como YYYY-MM-DD. */
export function todayISO(timeZone: string): string {
  const { year, month, day } = partsInZone(new Date(), timeZone)
  return `${year}-${pad2(month)}-${pad2(day)}`
}

/** Hora actual (0-23) en la zona horaria dada. */
export function currentHour(timeZone: string): number {
  return Number(new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
}

/**
 * Día de una gestión en la zona dada, como YYYY-MM-DD. Las registradas a mano solo
 * guardan la fecha, a medianoche UTC: convertirlas mostraría el día anterior.
 */
export function actionDateISO(timestamp: string, timeZone: string): string {
  if (/T00:00:00(\.0+)?(Z|\+00:00)$/.test(timestamp)) return timestamp.slice(0, 10)
  const { year, month, day } = partsInZone(new Date(timestamp), timeZone)
  return `${year}-${pad2(month)}-${pad2(day)}`
}

/** Primer día del mes actual (YYYY-MM-DD) en la zona horaria dada. */
export function startOfMonthISO(timeZone: string): string {
  const { year, month } = partsInZone(new Date(), timeZone)
  return `${year}-${pad2(month)}-01`
}

/** Primer día del mes anterior (YYYY-MM-DD) en la zona horaria dada. */
export function startOfPrevMonthISO(timeZone: string): string {
  const { year, month } = partsInZone(new Date(), timeZone)
  const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 }
  return `${prev.year}-${pad2(prev.month)}-01`
}

/** Año y mes actuales en la zona horaria dada. `month` es 1-12. */
export function currentYearMonth(timeZone: string): { year: number; month: number } {
  const { year, month } = partsInZone(new Date(), timeZone)
  return { year, month }
}

/** Número de días de un mes dado. `month` es 1-12. */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/** Suma días a una fecha YYYY-MM-DD. */
export function addDaysISO(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}
