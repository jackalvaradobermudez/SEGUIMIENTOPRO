'use server'

import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { hasPaidAnnual, isProPeriod, proPrice, type ProPeriod } from '@/lib/pro-plans'
import { WOMPI_PUBLIC_KEY, buildIntegritySignature } from '@/lib/wompi/config'

export async function createCheckoutSessionAction(period: ProPeriod) {
  if (!isProPeriod(period)) return { error: 'Elige si quieres pagar por mes o por año.' }
  if (!WOMPI_PUBLIC_KEY) {
    return { error: 'Los pagos no están configurados todavía. Contacta al administrador.' }
  }

  const business = await getActiveBusiness()
  const supabase = await createClient()

  let paidAnnualBefore: boolean
  try {
    paidAnnualBefore = await hasPaidAnnual(supabase, business.id)
  } catch {
    return { error: 'No se pudo iniciar el pago. Intenta de nuevo.' }
  }

  const amountInCents = proPrice(period, paidAnnualBefore) * 100
  const currency = 'COP'
  const reference = `pro-${business.id}-${Date.now()}`

  const { error: insertError } = await supabase.from('payment_transactions').insert({
    business_id: business.id,
    reference,
    amount_in_cents: amountInCents,
    currency,
    status: 'pending',
    plan: 'pro',
  })

  if (insertError) {
    return { error: 'No se pudo iniciar el pago. Intenta de nuevo.' }
  }

  let signature: string
  try {
    signature = buildIntegritySignature({ reference, amountInCents, currency })
  } catch {
    return { error: 'Los pagos no están configurados todavía. Contacta al administrador.' }
  }

  return {
    data: {
      publicKey: WOMPI_PUBLIC_KEY,
      currency,
      amountInCents,
      reference,
      signature,
    },
  }
}
