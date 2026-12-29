import { describe, it, expect } from 'vitest'
import { amountDueNow, applyPayments, buildInstallmentPlan } from './installments'

const plan = buildInstallmentPlan({ total: 100000, count: 3, firstDueDate: '2027-01-31', frequency: 'monthly' })

describe('buildInstallmentPlan', () => {
  it('puts the rounding difference in the last installment', () => {
    expect(plan.map((i) => i.amount)).toEqual([33333, 33333, 33334])
  })

  it('clamps monthly dates to the end of short months without drifting', () => {
    expect(plan.map((i) => i.due_date)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31'])
  })

  it('crosses year boundaries', () => {
    const p = buildInstallmentPlan({ total: 30, count: 3, firstDueDate: '2026-11-15', frequency: 'monthly' })
    expect(p.map((i) => i.due_date)).toEqual(['2026-11-15', '2026-12-15', '2027-01-15'])
  })

  it('supports weekly and 15-day intervals', () => {
    const dates = (frequency: 'weekly' | 'biweekly') =>
      buildInstallmentPlan({ total: 20, count: 2, firstDueDate: '2026-12-25', frequency })[1].due_date
    expect(dates('weekly')).toBe('2027-01-01')
    expect(dates('biweekly')).toBe('2027-01-09')
  })

  it('keeps cents when the total has them, and the sum matches', () => {
    const p = buildInstallmentPlan({ total: 100.01, count: 3, firstDueDate: '2027-01-01', frequency: 'monthly' })
    expect(p.map((i) => i.amount)).toEqual([33.33, 33.33, 33.35])
  })

  it('returns no plan when the total cannot be split', () => {
    expect(buildInstallmentPlan({ total: 2, count: 3, firstDueDate: '2027-01-01', frequency: 'monthly' })).toEqual([])
  })
})

describe('applyPayments', () => {
  it('covers installments in order and flags only the late ones', () => {
    const items = applyPayments(plan, 40000, '2027-03-15')
    expect(items.map((i) => [i.pending, i.status])).toEqual([[0, 'paid'], [26666, 'overdue'], [33334, 'pending']])
    expect(amountDueNow(items)).toBe(26666)
  })

  it('charges the next installment when nothing is late', () => {
    const items = applyPayments(plan, 40000, '2027-02-28')
    expect(items[1].status).toBe('partial')
    expect(amountDueNow(items)).toBe(26666)
  })

  it('owes nothing once fully paid', () => {
    expect(amountDueNow(applyPayments(plan, 100000, '2028-01-01'))).toBe(0)
  })
})
