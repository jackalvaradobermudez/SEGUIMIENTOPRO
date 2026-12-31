'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { saleSchema } from '@/lib/validations/sale'
import { checkMonthlySalesLimit, planLimitMessage } from '@/lib/plan-limits'
import { buildInstallmentPlan } from '@/lib/installments'

const SALE_ERRORS: Record<string, string> = {
  sale_client_missing: 'Ese cliente ya no existe. Elige otro.',
  sale_negative_total: 'El descuento no puede superar el valor de la venta.',
}

/** Guarda la venta completa o nada. Reintentar con el mismo `saleId` no la duplica. Su borrador se elimina. */
export async function createSaleAction(
  saleId: string,
  input: unknown,
  draftId?: string,
): Promise<{ error: string } | { success: true; id: string }> {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsedId = z.uuid().safeParse(saleId)
  const parsed = saleSchema.safeParse(input)
  if (!parsedId.success || !parsed.success) {
    return { error: parsed.error?.issues[0]?.message ?? 'Datos inválidos' }
  }
  const { data } = parsed
  const removeDraft = async () => {
    if (!z.uuid().safeParse(draftId).success) return
    const { error } = await supabase.from('sale_drafts').delete().eq('id', draftId!).eq('business_id', business.id)
    if (error) console.error('La venta quedó registrada, pero no se eliminó su borrador:', error.message)
  }

  // Un reintento de una venta ya guardada no gasta el límite del plan.
  const { data: saved } = await supabase
    .from('sales')
    .select('id')
    .eq('id', saleId)
    .eq('business_id', business.id)
    .maybeSingle()
  if (saved) {
    await removeDraft()
    revalidatePath('/dashboard', 'layout')
    return { success: true, id: saved.id }
  }

  const limitError = await checkMonthlySalesLimit(supabase, business)
  if (limitError) return limitError

  const dueDate = data.sale_type === 'credit' ? data.due_date || null : null
  const count = data.sale_type === 'credit' ? data.installments : 1
  const total =
    data.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) - data.discount + data.shipping_cost
  const plan =
    count > 1 && dueDate
      ? buildInstallmentPlan({
          total: Math.round(total * 100) / 100,
          count,
          firstDueDate: dueDate,
          frequency: data.installment_frequency,
        })
      : []
  if (count > 1 && plan.length === 0) {
    return { error: 'El total es muy bajo para dividirlo en esas cuotas.' }
  }

  const { data: id, error } = await supabase.rpc('create_sale', {
    p_sale_id: saleId,
    p_business_id: business.id,
    p_client_id: data.client_id,
    p_sale_date: data.sale_date,
    p_sale_type: data.sale_type,
    p_due_date: dueDate,
    p_discount: data.discount,
    p_shipping_cost: data.shipping_cost,
    p_payment_method: data.payment_method,
    p_notes: data.notes?.trim() || null,
    p_items: data.items,
    p_installments: plan,
  })

  if (error || !id) {
    const known = Object.keys(SALE_ERRORS).find((code) => error?.message.includes(code))
    return {
      error: planLimitMessage(error) ?? (known ? SALE_ERRORS[known] : 'No se pudo registrar la venta. No se guardó nada; intenta de nuevo.'),
    }
  }

  await removeDraft()
  revalidatePath('/dashboard', 'layout')
  return { success: true, id }
}

const CANCEL_ERRORS: Record<string, string> = {
  cancel_not_allowed: 'Esta venta ya está pagada o cancelada.',
  cancel_has_payments: 'Esta venta tiene abonos. Recarga la página para indicar si devolviste el dinero.',
}

/** `refunded` es obligatorio si la venta tiene abonos: si se devolvieron, se anulan. */
export async function cancelSaleAction(saleId: string, refunded: boolean | null) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase.rpc('cancel_sale', {
    p_sale_id: saleId,
    p_business_id: business.id,
    p_refunded: refunded,
  })

  if (error) {
    const known = Object.keys(CANCEL_ERRORS).find((code) => error.message.includes(code))
    return { error: known ? CANCEL_ERRORS[known] : 'No se pudo cancelar la venta. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

const DELETE_ERRORS: Record<string, string> = {
  delete_sale_missing: 'Esta venta ya no existe.',
  delete_sale_unconfirmed: 'El número no coincide con el de la venta. Revísalo y vuelve a intentarlo.',
}

/** `confirmNumber` es obligatorio salvo que la venta esté cancelada y sin abonos. */
export async function deleteSaleAction(
  saleId: string,
  confirmNumber: number | null,
): Promise<{ error: string } | { success: true }> {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase.rpc('delete_sale', {
    p_sale_id: saleId,
    p_business_id: business.id,
    p_confirm_number: confirmNumber,
  })

  if (error) {
    const known = Object.keys(DELETE_ERRORS).find((code) => error.message.includes(code))
    return { error: known ? DELETE_ERRORS[known] : 'No se pudo eliminar la venta. Intenta de nuevo.' }
  }

  // Sin revalidar: refrescaría esta misma pantalla, que ya no existe. El componente navega a la lista.
  return { success: true }
}
