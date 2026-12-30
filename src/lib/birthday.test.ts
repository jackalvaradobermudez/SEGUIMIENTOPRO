import { describe, expect, it } from 'vitest'
import { birthdayInMonth, parseBirthday, parseLocalDate } from './birthday'

const now = new Date('2026-12-30T12:00:00Z')

describe('parseBirthday', () => {
  it.each([
    ['05/01/1990', '1990-01-05'],
    ['25/01/1990', '1990-01-25'],
    ['5-1-1990', '1990-01-05'],
    ['05.01.90', '1990-01-05'],
    ['05/01/09', '2009-01-05'],
    ['1990-01-05', '1990-01-05'],
    ['25/01/1990 0:00', '1990-01-25'],
    ['29/02/2000', '2000-02-29'],
  ])('lee %s como día/mes/año', (text, expected) => expect(parseBirthday(text, now)).toBe(expected))

  it.each(['01/25/1990', '31/02/1990', '29/02/1990', '05/01', 'enero', '05/01/2027', ''])('rechaza %s', (text) =>
    expect(parseBirthday(text, now)).toBeNull(),
  )
})

describe('birthdayInMonth', () => {
  it('solo aparece en su mes', () => {
    expect(birthdayInMonth('1990-01-05', 2027, 1)).toBe('2027-01-05')
    expect(birthdayInMonth('1990-01-05', 2026, 12)).toBeNull()
  })
  it('pasa el 29 de febrero al 28 si el año no es bisiesto', () => {
    expect(birthdayInMonth('2000-02-29', 2027, 2)).toBe('2027-02-28')
    expect(birthdayInMonth('2000-02-29', 2028, 2)).toBe('2028-02-29')
  })
})

describe('parseLocalDate', () => {
  it('lee primero el día y acepta fechas futuras', () => {
    expect(parseLocalDate('05/01/2027')).toBe('2027-01-05')
    expect(parseLocalDate('5-1-27')).toBe('2027-01-05')
    expect(parseLocalDate('2027-01-05T00:00:00')).toBe('2027-01-05')
    expect(parseLocalDate('31/02/2027')).toBeNull()
  })
})
