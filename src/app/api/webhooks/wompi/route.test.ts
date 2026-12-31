import crypto from 'crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>
const db: { payment_transactions: Row; businesses: Row; failOn: string | null } = {
  payment_transactions: {},
  businesses: {},
  failOn: null,
}

// Imita lo que la ruta usa de Supabase, con una sola fila por tabla.
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: 'payment_transactions' | 'businesses') => {
      let changes: Row | null = null
      let matches = true
      const run = () => {
        if (changes && db.failOn === table) return { data: null, error: { message: 'sin conexión' } }
        if (matches && changes) Object.assign(db[table], changes)
        return { data: matches ? [{ ...db[table] }] : [], error: null }
      }
      const one = async () => {
        const { data, error } = run()
        return { data: data?.[0] ?? null, error }
      }
      const query = {
        select: () => query,
        update: (values: Row) => ((changes = values), query),
        eq: (key: string, value: unknown) => ((matches &&= db[table][key] === value), query),
        neq: (key: string, value: unknown) => ((matches &&= db[table][key] !== value), query),
        single: one,
        maybeSingle: one,
        then: (resolve: (value: unknown) => void) => resolve(run()),
      }
      return query
    },
  }),
}))

import { ANNUAL_LAUNCH_PRICE, ANNUAL_PRICE, MONTHLY_PRICE } from '@/lib/pro-plans'
import { POST } from './route'

const secret = 'secreto_de_prueba'
const DAY = 86_400_000

/** Un evento con la forma que documenta Wompi: `timestamp` en el primer nivel. */
function send({ status = 'APPROVED', ageMs = 0, reference = 'ref-1', amount = MONTHLY_PRICE * 100 } = {}) {
  const transaction = { id: '1-2-3', reference, status, amount_in_cents: amount, currency: 'COP' }
  const timestamp = Math.floor((Date.now() - ageMs) / 1000)
  const checksum = crypto
    .createHash('sha256')
    .update(`${transaction.id}${status}${transaction.amount_in_cents}${timestamp}${secret}`)
    .digest('hex')
  const properties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents']
  const body = { event: 'transaction.updated', data: { transaction }, environment: 'prod', signature: { properties, checksum }, timestamp }
  return POST(new Request('http://localhost/api/webhooks/wompi', { method: 'POST', body: JSON.stringify(body) }))
}

const daysLeft = () => Math.round((Date.parse(String(db.businesses.plan_expires_at)) - Date.now()) / DAY)

beforeEach(() => {
  process.env.WOMPI_EVENTS_SECRET = secret
  db.payment_transactions = { id: 't', reference: 'ref-1', status: 'pending', business_id: 'b' }
  db.businesses = { id: 'b', plan: 'free', plan_expires_at: null }
  db.failOn = null
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  delete process.env.WOMPI_EVENTS_SECRET
  vi.restoreAllMocks()
})

describe('Wompi webhook', () => {
  it('activates PRO, once, even if Wompi repeats the event', async () => {
    expect((await send()).status).toBe(200)
    expect((await send()).status).toBe(200)
    expect(db.payment_transactions.status).toBe('approved')
    expect(db.businesses.plan).toBe('pro')
    expect(daysLeft()).toBe(30)
  })

  it('adds a year for either annual price, keeping the trial days left', async () => {
    db.businesses = { id: 'b', plan: 'pro', plan_expires_at: new Date(Date.now() + 10 * DAY).toISOString() }
    await send({ amount: ANNUAL_LAUNCH_PRICE * 100 })
    expect(daysLeft()).toBe(375)

    db.payment_transactions = { ...db.payment_transactions, status: 'pending' }
    await send({ amount: ANNUAL_PRICE * 100 })
    expect(daysLeft()).toBe(740)
  })

  it('ignores an amount that is not the price of a plan', async () => {
    await send({ amount: 100 })
    expect(db.businesses.plan).toBe('free')
    expect(db.payment_transactions.status).toBe('pending')
  })

  it('accepts the last retry, 24 hours later', async () => {
    await send({ ageMs: DAY + 60_000 })
    expect(db.businesses.plan).toBe('pro')
  })

  it('keeps the days left when renewing early', async () => {
    db.businesses = { id: 'b', plan: 'pro', plan_expires_at: new Date(Date.now() + 10 * DAY).toISOString() }
    await send()
    expect(daysLeft()).toBe(40)
  })

  it('does not put an end date on a PRO plan that has none', async () => {
    db.businesses = { id: 'b', plan: 'pro', plan_expires_at: null }
    await send()
    expect(db.businesses.plan_expires_at).toBe(null)
  })

  it('asks Wompi to retry if the plan could not be activated, and the retry works', async () => {
    db.failOn = 'businesses'
    expect((await send()).status).toBe(500)
    expect(db.payment_transactions.status).toBe('pending')
    db.failOn = null
    expect((await send()).status).toBe(200)
    expect(db.businesses.plan).toBe('pro')
  })

  it('ignores declined payments and unknown references', async () => {
    await send({ status: 'DECLINED' })
    await send({ reference: 'otra' })
    expect(db.businesses.plan).toBe('free')
    expect(db.payment_transactions.status).toBe('declined')
  })
})
