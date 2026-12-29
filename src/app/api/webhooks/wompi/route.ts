import { NextResponse } from 'next/server'
import { verifyEventChecksum, PRO_PLAN_PRICE_COP } from '@/lib/wompi/config'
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
  signature: { properties: string[]; checksum: string; timestamp: number }
}

const STATUS_MAP: Record<WompiEventPayload['data']['transaction']['status'], string> = {
  PENDING: 'pending',
  APPROVED: 'approved',
  DECLINED: 'declined',
  VOIDED: 'voided',
  ERROR: 'error',
}

// Rechazamos eventos cuya firma sea más vieja que esta ventana (anti-replay).
const FRESHNESS_WINDOW_MS = 5 * 60 * 1000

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
  const eventAgeMs = Math.abs(Date.now() - payload.signature.timestamp * 1000)
  if (eventAgeMs > FRESHNESS_WINDOW_MS) {
    return NextResponse.json({ error: 'Evento expirado' }, { status: 401 })
  }

  const { transaction } = payload.data

  // Defensa en profundidad: solo aceptamos el pago exacto del plan PRO en COP.
  // Nunca confiamos en `status === 'APPROVED'` sin validar monto y moneda.
  const expectedAmount = PRO_PLAN_PRICE_COP * 100
  if (transaction.currency !== 'COP' || transaction.amount_in_cents !== expectedAmount) {
    return NextResponse.json({ received: true })
  }

  const status = STATUS_MAP[transaction.status] ?? 'pending'
  const supabase = createAdminClient()

  // Leemos el estado ANTES de actualizar para detectar reintentos de Wompi:
  // si ya estaba 'approved', no volvemos a extender el plan otros 30 días.
  const { data: existing } = await supabase
    .from('payment_transactions')
    .select('status, business_id')
    .eq('reference', transaction.reference)
    .single()

  if (!existing) {
    return NextResponse.json({ received: true })
  }

  const alreadyApproved = existing.status === 'approved'

  // No degradar una transacción ya aprobada (protege ante replays o
  // eventos fuera de orden que llegan después del APPROVED).
  if (alreadyApproved && status !== 'approved') {
    return NextResponse.json({ received: true })
  }

  await supabase
    .from('payment_transactions')
    .update({ status, wompi_transaction_id: transaction.id, updated_at: new Date().toISOString() })
    .eq('reference', transaction.reference)

  if (!alreadyApproved && status === 'approved') {
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 30)

    await supabase
      .from('businesses')
      .update({ plan: 'pro', plan_expires_at: expiresAt.toISOString() })
      .eq('id', existing.business_id)
  }

  return NextResponse.json({ received: true })
}
