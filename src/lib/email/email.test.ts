import { describe, it, expect } from 'vitest'
import { clientAlertEmail } from './messages'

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
