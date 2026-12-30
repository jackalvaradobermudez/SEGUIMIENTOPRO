import { describe, expect, it } from 'vitest'
import { collectionActionSchema } from './collection-action'

describe('collectionActionSchema', () => {
  const base = { action_type: 'call', action_date: '2026-12-30', promised_date: '', promised_amount: 0, notes: '' }

  it('accepts the form without a result', () => {
    const parsed = collectionActionSchema.safeParse({ ...base, result: '' })
    expect(parsed.success && parsed.data.result).toBe(undefined)
    expect(parsed.success).toBe(true)
  })

  it('still rejects unknown results and promises without a date', () => {
    expect(collectionActionSchema.safeParse({ ...base, result: 'x' }).success).toBe(false)
    expect(collectionActionSchema.safeParse({ ...base, result: 'promised' }).success).toBe(false)
  })
})
