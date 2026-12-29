/**
 * Días en que se puede contactar por cobranza en Colombia: la Ley 2300 de 2023
 * (art. 3) excluye domingos y festivos. Festivos: Ley 51 de 1983 y Ley 2578
 * (Virgen de Chiquinquirá, desde 2026).
 */
const DAY_MS = 86_400_000

const utc = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day))
const iso = (date: Date) => date.toISOString().slice(0, 10)
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS)

function easterSunday(year: number): Date {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return utc(year, Math.floor(n / 31), (n % 31) + 1)
}

const FIXED: [number, number][] = [[1, 1], [5, 1], [7, 20], [8, 7], [12, 8], [12, 25]]
const MOVED_TO_MONDAY: [number, number][] = [[1, 6], [3, 19], [6, 29], [7, 9], [8, 15], [10, 12], [11, 1], [11, 11]]
const FROM_EASTER = [-3, -2, 43, 64, 71]

export function colombianHolidays(year: number): string[] {
  const easter = easterSunday(year)
  return [
    ...FIXED.map(([m, d]) => utc(year, m, d)),
    ...MOVED_TO_MONDAY.map(([m, d]) => {
      const date = utc(year, m, d)
      return addDays(date, (8 - date.getUTCDay()) % 7)
    }),
    ...FROM_EASTER.map((offset) => addDays(easter, offset)),
  ].map(iso).sort()
}

export function isCollectionDay(date: string): boolean {
  return new Date(date).getUTCDay() !== 0 && !colombianHolidays(Number(date.slice(0, 4))).includes(date)
}

export function shiftISO(date: string, days: number): string {
  return iso(addDays(new Date(date), days))
}

export const isMonday = (date: string) => new Date(date).getUTCDay() === 1

/** Horario de la misma ley: lunes a viernes de 7 a. m. a 7 p. m. y sábados de 8 a. m. a 3 p. m. */
export function isCollectionTime(date: string, hour: number): boolean {
  if (!isCollectionDay(date)) return false
  return new Date(date).getUTCDay() === 6 ? hour >= 8 && hour < 15 : hour >= 7 && hour < 19
}

/** El día permitido más cercano, contando `date`, hacia adelante (1) o hacia atrás (-1). */
export function nearestCollectionDay(date: string, direction: 1 | -1): string {
  let day = date
  while (!isCollectionDay(day)) day = shiftISO(day, direction)
  return day
}

/** Próximo día y hora en que se puede escribir, si ahora no se puede. */
export function nextCollectionSlot(date: string, hour: number): { date: string; hour: number } {
  const opensAt = (day: string) => (new Date(day).getUTCDay() === 6 ? 8 : 7)
  const day = isCollectionDay(date) && hour < opensAt(date) ? date : nearestCollectionDay(shiftISO(date, 1), 1)
  return { date: day, hour: opensAt(day) }
}
