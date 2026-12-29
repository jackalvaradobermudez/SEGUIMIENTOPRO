import { describe, it, expect } from 'vitest'
import { colombianHolidays, isCollectionDay } from './collection-days'
import { clientAlertEmail } from './messages'

describe('collection days', () => {
  it('matches the published 2027 Colombian holiday calendar', () => {
    expect(colombianHolidays(2027)).toEqual([
      '2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-01', '2027-05-10',
      '2027-05-31', '2027-06-07', '2027-07-05', '2027-07-12', '2027-07-20', '2027-08-07', '2027-08-16',
      '2027-10-18', '2027-11-01', '2027-11-15', '2027-12-08', '2027-12-25',
    ])
  })

  it('excludes Sundays and holidays, and allows Saturdays', () => {
    expect(isCollectionDay('2027-01-03')).toBe(false)
    expect(isCollectionDay('2027-01-11')).toBe(false)
    expect(isCollectionDay('2027-01-02')).toBe(true)
  })
})

describe('clientAlertEmail', () => {
  const base = { sale_number: 7, installment_number: 2, installment_count: 3, balance: 26666 }
  const email = clientAlertEmail({
    clientName: '<b>Ana</b>',
    businessName: 'Rosa & Co',
    currency: 'COP',
    today: '2027-01-05',
    items: [{ ...base, due_date: '2027-01-04' }, { ...base, installment_number: 3, due_date: '2027-01-08' }],
  })

  it('separates overdue from upcoming payments', () => {
    expect(email.subject).toBe('Tienes un pago vencido con Rosa & Co')
    expect(email.text).toMatch(/Cuota 2 de 3: .*26\.666, venció el 4/)
    expect(email.text).toMatch(/Cuota 3 de 3: .*26\.666, vence el 8/)
  })

  it('escapes names in the HTML body', () => {
    expect(email.html).toContain('&lt;b&gt;Ana')
    expect(email.html).not.toContain('<b>')
  })
})
