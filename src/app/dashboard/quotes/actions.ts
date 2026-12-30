'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { convertQuoteSchema, quoteSchema } from '@/lib/validations/quote'
import { checkMonthlySalesLimit, planLimitMessage } from '@/lib/plan-limits'
import { buildInstallmentPlan } from '@/lib/installments'
import { todayISO } from '@/lib/time'

export async function saveQuoteAction(quoteId: string | null, input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = quoteSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }

  const { data } = parsed
  const today = todayISO(business.timezone)
  if (data.valid_until < today) return { error: 'La fecha de vencimiento ya pasó.' }

  const { data: id, error } = await supabase.rpc('save_quote', {
    p_business_id: business.id,
    p_quote_id: quoteId,
    p_client_id: data.client_id,
    p_quote_date: today,
    p_valid_until: data.valid_until,
    p_discount: data.discount,
    p_shipping_cost: data.shipping_cost,
    p_notes: data.notes?.trim() || null,
    p_items: data.items,
  })

  if (error || !id) {
    return {
      error: error?.message.includes('quote_not_editable')
        ? 'Esta cotización ya se convirtió en venta y no se puede editar.'
        : 'No se pudo guardar la cotización. Intenta de nuevo.',
    }
  }

  revalidatePath('/dashboard', 'layout')
  redirect(`/dashboard/quotes/${id}`)
}

export async function setQuoteStatusAction(quoteId: string, status: 'draft' | 'sent' | 'rejected') {
  if (!['draft', 'sent', 'rejected'].includes(status)) return { error: 'Estado inválido' }
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('quotes')
    .update({ status })
    .eq('id', quoteId)
    .eq('business_id', business.id)
    .is('sale_id', null)
    .select('id')

  if (error) return { error: 'No se pudo actualizar la cotización. Intenta de nuevo.' }
  if (data.length === 0) return { error: 'Esta cotización ya se convirtió en venta.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

const CONVERT_ERRORS: Record<string, string> = {
  quote_not_found: 'No se encontró la cotización.',
  quote_not_open: 'Esta cotización está marcada como no aceptada. Reábrela para convertirla.',
  quote_changed: 'La cotización cambió mientras la revisabas. Recarga la página.',
}

export async function convertQuoteAction(quoteId: string, input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = convertQuoteSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  const { data } = parsed

  const { data: quote } = await supabase
    .from('quotes')
    .select('sale_id')
    .eq('id', quoteId)
    .eq('business_id', business.id)
    .maybeSingle()
  if (!quote) return { error: CONVERT_ERRORS.quote_not_found }
  // Ya convertida: no gasta el límite del plan ni crea otra venta.
  if (quote.sale_id) redirect(`/dashboard/sales/${quote.sale_id}`)

  const limitError = await checkMonthlySalesLimit(supabase, business)
  if (limitError) return limitError

  const today = todayISO(business.timezone)
  if (data.installments > 0 && data.first_due_date < today) {
    return { error: 'La fecha del primer pago ya pasó.' }
  }
  const plan =
    data.installments > 0
      ? buildInstallmentPlan({
          total: data.total,
          count: data.installments,
          firstDueDate: data.first_due_date,
          frequency: data.frequency,
        })
      : []
  if (data.installments > 0 && plan.length === 0) {
    return { error: 'El total es muy bajo para dividirlo en esas cuotas.' }
  }

  const { data: saleId, error } = await supabase.rpc('convert_quote_to_sale', {
    p_quote_id: quoteId,
    p_sale_date: today,
    p_payment_method: data.payment_method,
    p_expected_total: data.total,
    p_installments: plan,
  })

  if (error || !saleId) {
    const known = Object.keys(CONVERT_ERRORS).find((code) => error?.message.includes(code))
    return {
      error: planLimitMessage(error) ?? (known ? CONVERT_ERRORS[known] : 'No se pudo registrar la venta. No se guardó nada; intenta de nuevo.'),
    }
  }

  revalidatePath('/dashboard', 'layout')
  redirect(`/dashboard/sales/${saleId}`)
}
