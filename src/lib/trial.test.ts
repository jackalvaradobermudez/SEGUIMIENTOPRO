import { describe, expect, it } from 'vitest'
import { trialDaysLabel, trialState } from './trial'

const now = new Date('2026-12-30T12:00:00Z')
const inDays = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString()
const trial = (days: number, plan = 'pro') => ({ plan, plan_expires_at: plan === 'pro' ? inDays(days) : null, trial_ends_at: inDays(days) })

describe('trialState', () => {
  it('counts the days left and warns only in the last week', () => {
    expect(trialState(trial(30), now)).toMatchObject({ status: 'active', daysLeft: 30, notice: false })
    expect(trialState(trial(7), now)).toMatchObject({ daysLeft: 7, notice: true })
    expect(trialState(trial(0.2), now)).toMatchObject({ daysLeft: 1, notice: true })
  })

  it('stops being a trial once a payment moves the expiry', () => {
    expect(trialState({ ...trial(10), plan_expires_at: inDays(40) }, now)).toBeNull()
  })

  it('says it ended when the account goes back to free, for two weeks', () => {
    expect(trialState(trial(-3, 'free'), now)).toMatchObject({ status: 'ended', notice: true })
    expect(trialState(trial(-20, 'free'), now)).toMatchObject({ status: 'ended', notice: false })
  })

  it('is null for accounts that never had one', () => {
    expect(trialState({ plan: 'free', plan_expires_at: null, trial_ends_at: null }, now)).toBeNull()
    expect(trialState({ plan: 'pro', plan_expires_at: null, trial_ends_at: inDays(5) }, now)).toBeNull()
  })

  it('matches the same instant written in two formats', () => {
    const ends = '2027-01-05T12:00:00+00:00'
    expect(trialState({ plan: 'pro', plan_expires_at: '2027-01-05T12:00:00Z', trial_ends_at: ends }, now)?.daysLeft).toBe(6)
  })
})

it('labels the days left', () => {
  expect(trialDaysLabel(12)).toBe('Quedan 12 días de prueba')
  expect(trialDaysLabel(1)).toBe('Último día de prueba')
})
