import { describe, expect, it } from 'vitest'
import { findBrokenPromises } from './promises'

const today = '2026-12-30'
const sales = [{ id: 's', sale_number: 1, client_id: 'c', balance: 50000 }]
const promise = (promised_date: string, promised_amount: number | null = null) => ({
  sale_id: 's',
  promised_date,
  promised_amount,
  created_at: '2026-12-20T15:00:00+00:00',
})
const payment = (amount: number, created_at: string) => ({ sale_id: 's', amount, created_at })
const broken = (actions: ReturnType<typeof promise>[], payments: ReturnType<typeof payment>[] = []) =>
  findBrokenPromises({ actions, sales, payments }, today).length

describe('findBrokenPromises', () => {
  it('cuenta la que venció ayer y no la que vence hoy', () => {
    expect(broken([promise('2026-12-29')])).toBe(1)
    expect(broken([promise('2026-12-30')])).toBe(0)
  })
  it('una fecha nueva reemplaza a la anterior', () => {
    expect(broken([promise('2027-01-05'), promise('2026-12-22')])).toBe(0)
  })
  it('sin venta con saldo no hay promesa que reclamar', () => {
    expect(findBrokenPromises({ actions: [promise('2026-12-22')], sales: [], payments: [] }, today)).toEqual([])
  })
  it('se cumple al pagar lo prometido después de prometerlo', () => {
    const late = '2026-12-28T10:00:00+00:00'
    expect(broken([promise('2026-12-29', 20000)], [payment(20000, late)])).toBe(0)
    expect(broken([promise('2026-12-29', 20000)], [payment(10000, late)])).toBe(1)
    expect(broken([promise('2026-12-29', 20000)], [payment(20000, '2026-12-19T10:00:00+00:00')])).toBe(1)
  })
})
