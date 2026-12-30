import { NextResponse } from 'next/server'
import { planExpiry, verifyEventChecksum } from '@/lib/wompi/config'
import { daysForAmount } from '@/lib/pro-plans'
import { createAdminClient } from '@/lib/supabase/admin'

interface WompiEventPayload {
  event: string
  data: {
    transaction: {
      id: string
      reference: string
      status: 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR'
      amount_in_cents: number
      currency: string
    }
  }
  signature: { properties: string[]; checksum: string }
  timestamp: number
}

const STATUS_MAP: Record<WompiEventPayload['data']['transaction']['status'], string> = {
  PENDING: 'pending',
  APPROVED: 'approved',
  DECLINED: 'declined',
  VOIDED: 'voided',
  ERROR: 'error',
}

// Wompi reintenta hasta 24 horas después con el mismo timestamp. Repetir un evento
// ya aplicado no hace nada, así que la ventana solo descarta los muy viejos.
const FRESHNESS_WINDOW_MS = 48 * 60 * 60 * 1000

/** Cualquier respuesta distinta de 200 hace que Wompi reintente. */
const retryLater = (message?: string) => {
  console.error('[wompi]', message ?? 'error desconocido')
  return NextResponse.json({ error: 'No se pudo procesar el evento' }, { status: 500 })
}

export async function POST(request: Request) {
  const payload = (await request.json()) as WompiEventPayload

  if (payload.event !== 'transaction.updated') {
    return NextResponse.json({ received: true })
  }

  let valid: boolean
  try {
    valid = verifyEventChecksum(payload)
  } catch {
    return NextResponse.json({ error: 'Wompi no está configurado' }, { status: 500 })
  }

  if (!valid) {
    return NextResponse.json({ error: 'Firma inválida' }, { status: 401 })
  }

  // Anti-replay: el timestamp de la firma debe ser reciente.
  const eventAgeMs = Math.abs(Date.now() - payload.timestamp * 1000)
  if (eventAgeMs > FRESHNESS_WINDOW_MS) {
    return NextResponse.json({ error: 'Evento expirado' }, { status: 401 })
  }

  const { transaction } = payload.data

  // Defensa en profundidad: solo aceptamos el pago exacto de un plan PRO en COP, y el monto
  // pagado decide cuántos días se suman.
  // Nunca confiamos en `status === 'APPROVED'` sin validar monto y moneda.
  const days = daysForAmount(transaction.amount_in_cents)
  if (transaction.currency !== 'COP' || !days) {
    if (transaction.status === 'APPROVED') {
      console.error('[wompi] pago aprobado que no corresponde a ningún plan:', transaction.reference)
    }
    return NextResponse.json({ received: true })
  }

  const status = STATUS_MAP[transaction.status] ?? 'pending'
  const supabase = createAdminClient()

  const { data: existing, error: readError } = await supabase
    .from('payment_transactions')
    .select('status, business_id')
    .eq('reference', transaction.reference)
    .maybeSingle()

  if (readError) return retryLater(readError.message)
  // Referencia ajena, o reintento de un pago ya aplicado.
  if (!existing || existing.status === 'approved') {
    return NextResponse.json({ received: true })
  }

  // El filtro por estado evita que dos eventos simultáneos sumen el plan dos veces.
  const { data: claimed, error: updateError } = await supabase
    .from('payment_transactions')
    .update({ status, wompi_transaction_id: transaction.id, updated_at: new Date().toISOString() })
    .eq('reference', transaction.reference)
    .neq('status', 'approved')
    .select('id')

  if (updateError) return retryLater(updateError.message)
  if (claimed.length === 0 || status !== 'approved') {
    return NextResponse.json({ received: true })
  }

  const planError = await activatePlan(supabase, existing.business_id, days)
  if (planError) {
    // Se libera el pago para que el reintento de Wompi vuelva a activar el plan.
    await supabase
      .from('payment_transactions')
      .update({ status: existing.status })
      .eq('reference', transaction.reference)
    return retryLater(planError)
  }

  return NextResponse.json({ received: true })
}

/** Suma los días pagados; si el plan sigue activo, desde su vencimiento. Devuelve el error, o null. */
async function activatePlan(
  supabase: ReturnType<typeof createAdminClient>,
  businessId: string,
  days: number,
): Promise<string | null> {
  const { data: business, error } = await supabase
    .from('businesses')
    .select('plan, plan_expires_at')
    .eq('id', businessId)
    .single()
  if (error) return error.message

  // PRO sin vencimiento: un pago no debe ponerle fecha.
  if (business.plan === 'pro' && !business.plan_expires_at) return null

  const { error: planError } = await supabase
    .from('businesses')
    .update({ plan: 'pro', plan_expires_at: planExpiry(business, days) })
    .eq('id', businessId)
  return planError?.message ?? null
}
