const pad2 = (n: number) => String(n).padStart(2, '0')

/** Fecha escrita como día/mes/año o AAAA-MM-DD, en AAAA-MM-DD. null si no es válida. */
export function parseLocalDate(text: string, fullYear = (shortYear: number) => 2000 + shortYear): string | null {
  // Excel puede agregar la hora: "25/01/1990 0:00".
  const date = text.trim().split(/[T\s]/)[0]
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(date)
  const local = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/.exec(date)
  if (!iso && !local) return null

  const [yearText, month, day] = iso ? [iso[1], Number(iso[2]), Number(iso[3])] : [local![3], Number(local![2]), Number(local![1])]
  const year = yearText.length === 2 ? fullYear(Number(yearText)) : Number(yearText)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  if (parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return null
  return `${year}-${pad2(month)}-${pad2(day)}`
}

/** Fecha de nacimiento escrita como día/mes/año o AAAA-MM-DD, en AAAA-MM-DD. null si no es válida. */
export function parseBirthday(text: string, now = new Date()): string | null {
  const date = parseLocalDate(text, (year) => year + (year > now.getFullYear() % 100 ? 1900 : 2000))
  return date && Number(date.slice(0, 4)) >= 1900 && new Date(date) <= now ? date : null
}

/** Día en que se celebra en un año y mes (1-12), o null si no cae en ese mes. El 29 de febrero pasa al 28. */
export function birthdayInMonth(birthday: string, year: number, month: number): string | null {
  const [, birthMonth, birthDay] = birthday.slice(0, 10).split('-').map(Number)
  if (birthMonth !== month) return null
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${pad2(month)}-${pad2(Math.min(birthDay, lastDay))}`
}
