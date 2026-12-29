import { describe, it, expect } from 'vitest'
import { getEffectiveSaleStatus } from './sale-status'

const today = '2026-12-29'
const sale = { status: 'pending' as const, due_date: '2026-12-28', balance: 100, paid_amount: 0 }

describe('getEffectiveSaleStatus', () => {
  it('marks an unpaid sale as overdue once its due date has passed', () => {
    expect(getEffectiveSaleStatus(sale, today)).toBe('overdue')
  })

  it('marks a partially paid sale as overdue once its due date has passed', () => {
    expect(getEffectiveSaleStatus({ ...sale, status: 'partial', paid_amount: 50 }, today)).toBe('overdue')
  })

  it('does not mark a sale as overdue on its due date', () => {
    expect(getEffectiveSaleStatus({ ...sale, due_date: today }, today)).toBe('pending')
  })

  it('never marks a sale without due date as overdue', () => {
    expect(getEffectiveSaleStatus({ ...sale, due_date: null }, today)).toBe('pending')
  })

  it('keeps paid and cancelled sales as they are', () => {
    expect(getEffectiveSaleStatus({ ...sale, status: 'paid', balance: 0, paid_amount: 100 }, today)).toBe('paid')
    expect(getEffectiveSaleStatus({ ...sale, status: 'cancelled' }, today)).toBe('cancelled')
  })

  it('corrects a stored overdue status when the due date has not passed', () => {
    const future = { ...sale, status: 'overdue' as const, due_date: '2027-01-15' }
    expect(getEffectiveSaleStatus(future, today)).toBe('pending')
    expect(getEffectiveSaleStatus({ ...future, paid_amount: 10 }, today)).toBe('partial')
  })
})
