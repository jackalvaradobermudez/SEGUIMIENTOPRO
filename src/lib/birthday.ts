const pad2 = (n: number) => String(n).padStart(2, '0')

/** Fecha de nacimiento escrita como día/mes/año o AAAA-MM-DD, en AAAA-MM-DD. null si no es válida. */
export function parseBirthday(text: string, now = new Date()): string | null {
  // Excel puede agregar la hora: "25/01/1990 0:00".
  const date = text.trim().split(/[T\s]/)[0]
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(date)
  const local = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/.exec(date)
  if (!iso && !local) return null

  const [yearText, month, day] = iso ? [iso[1], Number(iso[2]), Number(iso[3])] : [local![3], Number(local![2]), Number(local![1])]
  let year = Number(yearText)
  if (yearText.length === 2) year += year > now.getFullYear() % 100 ? 1900 : 2000

  const parsed = new Date(Date.UTC(year, month - 1, day))
  const exists = parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day
  if (!exists || year < 1900 || parsed > now) return null
  return `${year}-${pad2(month)}-${pad2(day)}`
}

/** Día en que se celebra en un año y mes (1-12), o null si no cae en ese mes. El 29 de febrero pasa al 28. */
export function birthdayInMonth(birthday: string, year: number, month: number): string | null {
  const [, birthMonth, birthDay] = birthday.slice(0, 10).split('-').map(Number)
  if (birthMonth !== month) return null
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${pad2(month)}-${pad2(Math.min(birthDay, lastDay))}`
}
