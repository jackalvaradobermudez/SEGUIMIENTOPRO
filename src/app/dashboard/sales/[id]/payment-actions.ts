'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { paymentSchema } from '@/lib/validations/payment'

const PAYMENT_ERRORS: Record<string, string> = {
  payment_sale_missing: 'No se encontró la venta.',
  payment_sale_cancelled: 'Esta venta está cancelada y no recibe abonos. Recarga la página.',
  payment_exceeds_balance: 'El abono supera el saldo pendiente. Recarga la página para ver el saldo actual.',
}

export async function registerPaymentAction(saleId: string, input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = paymentSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed

  // El saldo y el estado de la venta los revisa la base de datos (migración 034).
  const { error } = await supabase.from('payments').insert({
    sale_id: saleId,
    business_id: business.id,
    amount: data.amount,
    payment_date: data.payment_date,
    payment_method: data.payment_method,
    receipt_number: data.receipt_number?.trim() || null,
    notes: data.notes?.trim() || null,
    deleted_at: null,
  })

  if (error) {
    const known = Object.keys(PAYMENT_ERRORS).find((code) => error.message.includes(code))
    return { error: known ? PAYMENT_ERRORS[known] : 'No se pudo registrar el abono. Intenta de nuevo.' }
  }

  revalidatePath(`/dashboard/sales/${saleId}`)
  revalidatePath('/dashboard/sales')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function voidPaymentAction(saleId: string, paymentId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase
    .from('payments')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', paymentId)
    .eq('business_id', business.id)

  if (error) {
    return { error: 'No se pudo anular el abono. Intenta de nuevo.' }
  }

  revalidatePath(`/dashboard/sales/${saleId}`)
  revalidatePath('/dashboard/sales')
  revalidatePath('/dashboard')
  return { success: true }
}
