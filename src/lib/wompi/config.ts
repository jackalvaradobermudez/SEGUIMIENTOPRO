import crypto from 'crypto'

export const WOMPI_PUBLIC_KEY = process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY

export const PRO_PLAN_PRICE_COP = 29_900

const DAY_MS = 86_400_000

/** Nuevo vencimiento al pagar: renovar antes de tiempo no pierde los días que quedan. */
export function planExpiry(
  current: { plan: string; plan_expires_at: string | null },
  days: number,
  now = new Date(),
): string {
  const active = current.plan === 'pro' && current.plan_expires_at ? Date.parse(current.plan_expires_at) : 0
  return new Date(Math.max(now.getTime(), active) + days * DAY_MS).toISOString()
}

/** La renovación se ofrece en los últimos 30 días del plan. */
export function canRenewPlan(expiresAt: string | null, now = new Date()): boolean {
  return expiresAt != null && Date.parse(expiresAt) - now.getTime() <= 30 * DAY_MS
}

/** SHA256(reference + amountInCents + currency + integritySecret) — firma para abrir el widget de checkout. */
export function buildIntegritySignature(params: {
  reference: string
  amountInCents: number
  currency: string
}): string {
  const secret = process.env.WOMPI_INTEGRITY_SECRET
  if (!secret) {
    throw new Error('WOMPI_INTEGRITY_SECRET no está configurado')
  }
  const raw = `${params.reference}${params.amountInCents}${params.currency}${secret}`
  return crypto.createHash('sha256').update(raw).digest('hex')
}

/**
 * Verifica el checksum de un evento de Wompi.
 * checksum = SHA256(valores de signature.properties en orden + timestamp + eventsSecret)
 */
export function verifyEventChecksum(payload: {
  data: Record<string, unknown>
  signature: { properties: string[]; checksum: string }
  /** Va en el primer nivel del evento, no dentro de `signature`. */
  timestamp: number
}): boolean {
  const secret = process.env.WOMPI_EVENTS_SECRET
  if (!secret) {
    throw new Error('WOMPI_EVENTS_SECRET no está configurado')
  }

  const values = payload.signature.properties.map((path) => {
    const value = path.split('.').reduce<unknown>((acc, key) => {
      if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key]
      return undefined
    }, payload.data)
    return String(value ?? '')
  })

  const raw = `${values.join('')}${payload.timestamp}${secret}`
  const computed = crypto.createHash('sha256').update(raw).digest('hex')

  // Comparación en tiempo constante para evitar timing attacks.
  const a = Buffer.from(computed, 'utf8')
  const b = Buffer.from(payload.signature.checksum.toLowerCase(), 'utf8')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}
