import crypto from 'crypto'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { buildIntegritySignature, canRenewPlan, planExpiry, verifyEventChecksum } from './config'

function sha256(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex')
}

describe('buildIntegritySignature', () => {
  const secret = 'prod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6'

  beforeEach(() => {
    process.env.WOMPI_INTEGRITY_SECRET = secret
  })

  afterEach(() => {
    delete process.env.WOMPI_INTEGRITY_SECRET
  })

  it('matches SHA256(reference + amountInCents + currency + secret) per the Wompi docs example', () => {
    const params = { reference: 'sk8-438k4-xmxm392-sn2m', amountInCents: 2490000, currency: 'COP' }
    const expected = sha256(`${params.reference}${params.amountInCents}${params.currency}${secret}`)
    expect(buildIntegritySignature(params)).toBe(expected)
  })

  it('produces a 64-character hex digest', () => {
    const signature = buildIntegritySignature({ reference: 'abc-123', amountInCents: 1000, currency: 'COP' })
    expect(signature).toMatch(/^[a-f0-9]{64}$/)
  })

  it('throws if the integrity secret is not configured', () => {
    delete process.env.WOMPI_INTEGRITY_SECRET
    expect(() => buildIntegritySignature({ reference: 'x', amountInCents: 1, currency: 'COP' })).toThrow()
  })
})

describe('verifyEventChecksum', () => {
  const secret = 'prod_events_OcHnIzeBl5socpwByQ4hA52Em3USQ93Z'

  beforeEach(() => {
    process.env.WOMPI_EVENTS_SECRET = secret
  })

  afterEach(() => {
    delete process.env.WOMPI_EVENTS_SECRET
  })

  function buildPayload(checksum: string) {
    return {
      data: {
        transaction: {
          id: '1234-1610641025-49201',
          status: 'APPROVED',
          amount_in_cents: 4490000,
        },
      },
      signature: {
        properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
        checksum,
      },
      timestamp: 1530291411,
    }
  }

  it('accepts a checksum computed the same way Wompi documents it', () => {
    const raw = `1234-1610641025-49201APPROVED44900001530291411${secret}`
    const validChecksum = sha256(raw)
    expect(verifyEventChecksum(buildPayload(validChecksum))).toBe(true)
  })

  it('rejects a tampered checksum', () => {
    expect(verifyEventChecksum(buildPayload('0'.repeat(64)))).toBe(false)
  })

  it('rejects a payload whose data was modified after signing (amount tampering)', () => {
    const raw = `1234-1610641025-49201APPROVED44900001530291411${secret}`
    const validChecksum = sha256(raw)
    const payload = buildPayload(validChecksum)
    payload.data.transaction.amount_in_cents = 1 // attacker lowers the charged amount
    expect(verifyEventChecksum(payload)).toBe(false)
  })

  it('throws if the events secret is not configured', () => {
    delete process.env.WOMPI_EVENTS_SECRET
    expect(() => verifyEventChecksum(buildPayload('irrelevant'))).toThrow()
  })
})

describe('plan dates', () => {
  const now = new Date('2026-12-30T12:00:00Z')

  it('adds the paid days after the current expiry, or from today if it already ended', () => {
    expect(planExpiry({ plan: 'pro', plan_expires_at: '2027-01-09T12:00:00Z' }, 30, now)).toBe('2027-02-08T12:00:00.000Z')
    expect(planExpiry({ plan: 'pro', plan_expires_at: '2026-12-01T12:00:00Z' }, 30, now)).toBe('2027-01-29T12:00:00.000Z')
    expect(planExpiry({ plan: 'free', plan_expires_at: null }, 30, now)).toBe('2027-01-29T12:00:00.000Z')
  })

  it('offers renewal only in the last 30 days', () => {
    expect(canRenewPlan('2027-01-20T00:00:00Z', now)).toBe(true)
    expect(canRenewPlan('2027-07-07T00:00:00Z', now)).toBe(false)
    expect(canRenewPlan(null, now)).toBe(false)
  })
})
