import { describe, expect, it } from 'vitest'
import { annualSaving, daysForAmount, proPrice } from './pro-plans'

describe('PRO prices', () => {
  it('gives the launch price only for the first year', () => {
    expect(proPrice('annual', false)).toBe(149_000)
    expect(proPrice('annual', true)).toBe(299_000)
    expect(proPrice('monthly', true)).toBe(29_900)
  })

  it('turns every price it charges into days, and nothing else', () => {
    expect(daysForAmount(proPrice('monthly', false) * 100)).toBe(30)
    expect(daysForAmount(proPrice('annual', false) * 100)).toBe(365)
    expect(daysForAmount(proPrice('annual', true) * 100)).toBe(365)
    expect(daysForAmount(100)).toBeNull()
  })

  it('compares a year with twelve monthly payments', () => {
    expect(annualSaving(149_000)).toBe(209_800)
    expect(annualSaving(299_000)).toBe(59_800)
  })
})
