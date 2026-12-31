'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { adjustmentSchema, importOrderSchema, orderSchema, periodSchema } from '@/lib/validations/order'
import { planLimitMessage } from '@/lib/plan-limits'
import { todayISO } from '@/lib/time'

const uuid = z.string().uuid()

const SAVE_ERRORS: Record<string, string> = {
  order_not_editable: 'Este pedido ya se guardó como recibido. Ábrelo desde Pedidos para corregirlo.',
  order_product_missing: 'Uno de los productos ya no existe. Recarga la página.',
}

export async function saveOrderAction(orderId: string, input: unknown, received: boolean) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = orderSchema.safeParse(input)
  if (!parsed.success || !uuid.safeParse(orderId).success) {
    return { error: parsed.error?.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed
  const today = todayISO(business.timezone)
  if (data.order_date > today) return { error: 'La fecha del pedido no puede ser futura.' }

  const { error } = await supabase.rpc('save_supplier_order', {
    p_business_id: business.id,
    p_order_id: orderId,
    p_order_date: data.order_date,
    p_discount_percent: data.discount_percent,
    p_notes: data.notes?.trim() || null,
    p_items: data.items.map(({ product_id, quantity, unit_price, unit_points }) => ({
      product_id,
      quantity,
      unit_price,
      unit_points,
    })),
    p_received_date: received ? today : null,
  })

  if (error) {
    const known = Object.keys(SAVE_ERRORS).find((code) => error.message.includes(code))
    return { error: known ? SAVE_ERRORS[known] : 'No se pudo guardar el pedido. No cambió nada; intenta de nuevo.' }
  }

  revalidatePath('/dashboard', 'layout')
  redirect(`/dashboard/orders/${orderId}`)
}

/** Guarda la orden leída del PDF: crea lo que falte y, si ya llegó, suma las existencias. Todo o nada. */
export async function importOrderAction(orderId: string, input: unknown, received: boolean) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = importOrderSchema.safeParse(input)
  if (!parsed.success || !uuid.safeParse(orderId).success) {
    return { error: parsed.error?.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed
  const today = todayISO(business.timezone)
  if (data.order_date > today) return { error: 'La fecha de la orden no puede ser futura.' }

  const { error } = await supabase.rpc('import_supplier_order', {
    p_business_id: business.id,
    p_order_id: orderId,
    p_company_number: data.company_number,
    p_order_date: data.order_date,
    p_discount_percent: data.discount_percent,
    p_notes: data.notes,
    p_items: data.items,
    p_received_date: received ? today : null,
  })
  if (error) {
    if (error.message.includes('order_already_imported')) {
      return { error: `La orden ${data.company_number} ya está cargada. Búscala en Pedidos.` }
    }
    const known = Object.keys(SAVE_ERRORS).find((code) => error.message.includes(code))
    return {
      error:
        planLimitMessage(error) ??
        (known ? SAVE_ERRORS[known] : 'No se pudo cargar el pedido. No cambió nada; intenta de nuevo.'),
    }
  }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

export async function receiveOrderAction(orderId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase.rpc('receive_supplier_order', {
    p_order_id: orderId,
    p_received_date: todayISO(business.timezone),
  })
  if (error) return { error: 'No se pudo recibir el pedido. No cambió nada; intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

export async function undoReceiptAction(orderId: string) {
  await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase.rpc('undo_supplier_order_receipt', { p_order_id: orderId })
  if (error) return { error: 'No se pudo deshacer. No cambió nada; intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

export async function deleteOrderAction(orderId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  // Uno recibido ya sumó existencias: primero hay que deshacerlo.
  const { data, error } = await supabase
    .from('supplier_orders')
    .delete()
    .eq('id', orderId)
    .eq('business_id', business.id)
    .eq('status', 'pending')
    .select('id')
  if (error || data.length === 0) return { error: 'No se pudo eliminar el pedido. Recarga la página.' }

  revalidatePath('/dashboard', 'layout')
  redirect('/dashboard/orders')
}

export async function attachInvoiceAction(orderId: string, documentId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('supplier_orders')
    .update({ document_id: documentId })
    .eq('id', orderId)
    .eq('business_id', business.id)
    .select('id')
  if (error || data.length === 0) {
    return { error: 'La factura quedó en Documentos, pero no se pudo unir al pedido. Intenta de nuevo.' }
  }

  revalidatePath(`/dashboard/orders/${orderId}`)
  return { success: true }
}

export async function savePeriodAction(periodId: string | null, input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = periodSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }

  const { goal, ...data } = parsed.data
  const values = { ...data, goal_points: data.levels[goal].points }

  const { data: saved, error } = periodId
    ? await supabase.from('program_periods').update(values).eq('id', periodId).eq('business_id', business.id).select('id')
    : await supabase.from('program_periods').insert({ ...values, business_id: business.id }).select('id')

  if (error || saved.length === 0) {
    return {
      error: error?.message.includes('period_overlap')
        ? 'Estas fechas se cruzan con otro trimestre que ya guardaste.'
        : 'No se pudo guardar la meta. Intenta de nuevo.',
    }
  }

  revalidatePath('/dashboard', 'layout')
  redirect('/dashboard/orders')
}

export async function addAdjustmentAction(input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = adjustmentSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }

  const { error } = await supabase.from('point_adjustments').insert({ ...parsed.data, business_id: business.id })
  if (error) return { error: 'No se pudieron guardar los puntos. Intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

export async function deleteAdjustmentAction(id: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase.from('point_adjustments').delete().eq('id', id).eq('business_id', business.id)
  if (error) return { error: 'No se pudo quitar. Intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}
