import { describe, it, expect } from 'vitest'
import { colombianHolidays, isCollectionDay, isCollectionTime, nextCollectionSlot } from './collection-days'
import { planReminders, reminderMessage, stageOn, type PastContact, type Receivable } from './plan'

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

describe('collection hours', () => {
  it('allows weekdays 7-19 and Saturdays 8-15', () => {
    expect(isCollectionTime('2027-01-04', 6)).toBe(false)
    expect(isCollectionTime('2027-01-04', 7)).toBe(true)
    expect(isCollectionTime('2027-01-04', 19)).toBe(false)
    expect(isCollectionTime('2027-01-02', 7)).toBe(false)
    expect(isCollectionTime('2027-01-02', 14)).toBe(true)
    expect(isCollectionTime('2027-01-02', 15)).toBe(false)
    expect(isCollectionTime('2027-01-03', 10)).toBe(false)
  })

  it('finds the next allowed slot', () => {
    expect(nextCollectionSlot('2027-01-04', 5)).toEqual({ date: '2027-01-04', hour: 7 })
    expect(nextCollectionSlot('2027-01-08', 20)).toEqual({ date: '2027-01-09', hour: 8 })
    // Sábado por la tarde, domingo y lunes festivo.
    expect(nextCollectionSlot('2027-01-09', 16)).toEqual({ date: '2027-01-12', hour: 7 })
  })
})

describe('stageOn', () => {
  it('follows the 3 before, same day, 3 after and 10 after calendar', () => {
    const due = '2027-02-10' // miércoles
    expect(stageOn(due, '2027-02-05')).toBeNull()
    expect(stageOn(due, '2027-02-06')).toBe('soon') // el 7 es domingo
    expect(stageOn(due, '2027-02-09')).toBe('soon')
    expect(stageOn(due, '2027-02-10')).toBe('due')
    expect(stageOn(due, '2027-02-11')).toBeNull()
    expect(stageOn(due, '2027-02-13')).toBe('overdue')
    expect(stageOn(due, '2027-02-19')).toBe('overdue')
    expect(stageOn(due, '2027-02-20')).toBe('final')
    expect(stageOn(due, '2027-06-01')).toBe('final')
  })

  it('moves the due-day notice before a Sunday and the overdue one after', () => {
    expect(stageOn('2027-02-14', '2027-02-13')).toBe('due')
    // +3 es domingo 21: pasa al lunes 22.
    expect(stageOn('2027-02-18', '2027-02-21')).toBeNull()
    expect(stageOn('2027-02-18', '2027-02-22')).toBe('overdue')
  })
})

describe('planReminders', () => {
  const today = '2027-02-10'
  const row = (over: Partial<Receivable> = {}): Receivable => ({
    sale_id: 's1', client_id: 'c1', sale_number: 7, installment_number: null, installment_count: null,
    due_date: today, balance: 50000, ...over,
  })
  const contact = (over: Partial<PastContact> = {}): PastContact => ({
    clientId: 'c1', saleId: 's1', date: '2027-02-08', type: 'whatsapp', promisedDate: null, ...over,
  })
  const plan = (receivables: Receivable[], contacts: PastContact[] = [], sent: string[] = []) =>
    planReminders({ receivables, contacts, sentKeys: new Set(sent), channel: 'whatsapp', today })

  it('groups all the debts of a client in one reminder', () => {
    const result = plan([row(), row({ sale_id: 's2', sale_number: 8, due_date: '2027-02-05', balance: 20000 })])
    expect(result).toHaveLength(1)
    expect(result[0].items.map((i) => i.saleNumber)).toEqual([8, 7])
    expect(result[0].total).toBe(70000)
    expect(result[0].block).toBeNull()
  })

  it('does not repeat a stage already sent, but sends the next one', () => {
    expect(plan([row()], [], ['due:s1:0:2027-02-10'])).toEqual([])
    expect(plan([row()], [], ['soon:s1:0:2027-02-10'])).toHaveLength(1)
  })

  it('allows one contact a day, by any channel', () => {
    expect(plan([row()], [contact({ date: today })])[0].block).toEqual({ reason: 'contacted_today' })
  })

  it('blocks a second channel within 7 days, not the same one', () => {
    expect(plan([row()], [contact()])[0].block).toBeNull()
    expect(plan([row()], [contact({ type: 'call' })])[0].block).toEqual({ reason: 'other_channel', date: '2027-02-08' })
    expect(plan([row()], [contact({ type: 'call', date: '2027-02-03' })])[0].block).toBeNull()
  })

  it('waits for a payment promise, and only for that sale', () => {
    const promise = contact({ promisedDate: '2027-02-12' })
    expect(plan([row()], [promise])[0].block).toEqual({ reason: 'promise', date: '2027-02-12' })
    const mixed = plan([row(), row({ sale_id: 's2', sale_number: 8 })], [promise])
    expect(mixed[0].items.map((i) => i.saleId)).toEqual(['s2'])
    expect(mixed[0].block).toBeNull()
    expect(plan([row()], [contact({ promisedDate: '2027-02-09' })])[0].block).toBeNull()
  })
})

describe('paid claims', () => {
  const today = '2027-02-10'
  const row = (sale_id: string, due_date: string): Receivable => ({
    sale_id, client_id: 'c1', sale_number: 7, installment_number: null, installment_count: null, due_date, balance: 50000,
  })
  const plan = (receivables: Receivable[], sent: string[] = []) =>
    planReminders({
      receivables, contacts: [], sentKeys: new Set(sent), channel: 'whatsapp', today,
      paidClaims: new Map([['s1:0:2027-02-08', '2027-02-09']]),
    })

  it('shows the claim even when no reminder is due, without allowing a message', () => {
    expect(plan([row('s1', '2027-02-08')])[0].block).toEqual({ reason: 'paid_claim', date: '2027-02-09' })
  })

  it('keeps reminding the other debts of the client', () => {
    const [reminder] = plan([row('s1', '2027-02-08'), row('s2', today)])
    expect(reminder.items.map((i) => i.saleId)).toEqual(['s2'])
    expect(reminder.block).toBeNull()
  })
})

describe('reminderMessage', () => {
  const item = {
    key: 'k', stage: 'due' as const, saleId: 's1', saleNumber: 7, installmentNumber: null, installmentCount: null,
    dueDate: '2027-02-10', balance: 50000,
  }
  const base = { clientName: 'Ana', businessName: 'Rosa', currency: 'COP', today: '2027-02-10' }
  const templates = {
    reminder_soft: 'suave {fecha_vencimiento}', reminder_due_day: 'hoy {numero_venta}', reminder_overdue: 'hace {dias_vencido}',
  }

  it('uses the business template that matches the date', () => {
    expect(reminderMessage({ ...base, templates, items: [item] })).toBe('hoy 7')
    expect(reminderMessage({ ...base, templates, items: [{ ...item, dueDate: '2027-02-07' }] })).toBe('hace 3')
    expect(reminderMessage({ ...base, templates, items: [{ ...item, dueDate: '2027-02-13' }] })).toMatch(/^suave 13/)
  })

  it('lists each debt when there are several', () => {
    const text = reminderMessage({
      ...base,
      templates,
      items: [{ ...item, saleNumber: 6, dueDate: '2027-02-01', installmentNumber: 2, installmentCount: 3 }, item],
    })
    expect(text).toMatch(/Compra #6 · Cuota 2 de 3: .*50\.000, venció el 1/)
    expect(text).toMatch(/Compra #7: .*50\.000, vence hoy/)
    expect(text).toMatch(/Total: .*100\.000/)
  })
})
