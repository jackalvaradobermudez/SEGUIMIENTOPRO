'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { saleSchema } from '@/lib/validations/sale'
import { checkMonthlySalesLimit } from '@/lib/plan-limits'
import { buildInstallmentPlan } from '@/lib/installments'

export async function createSaleAction(input: unknown, options?: { skipRedirect?: boolean }) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const limitError = await checkMonthlySalesLimit(supabase, business)
  if (limitError) return limitError

  const parsed = saleSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed
  const installmentCount = data.sale_type === 'credit' ? data.installments : 1
  const expectedTotal =
    data.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) - data.discount + data.shipping_cost + data.previous_balance

  if (installmentCount > 1 && expectedTotal < installmentCount) {
    return { error: 'El total es muy bajo para dividirlo en esas cuotas.' }
  }

  const { data: sale, error: saleError } = await supabase
    .from('sales')
    .insert({
      business_id: business.id,
      client_id: data.client_id,
      sale_date: data.sale_date,
      sale_type: data.sale_type,
      due_date: data.sale_type === 'credit' ? data.due_date || null : null,
      installments: installmentCount,
      discount: data.discount,
      shipping_cost: data.shipping_cost,
      previous_balance: data.previous_balance,
      payment_method: data.payment_method,
      notes: data.notes?.trim() || null,
      deleted_at: null,
    })
    .select('id, total_amount')
    .single()

  if (saleError?.message.includes('previous_balance_changed')) {
    return { error: 'El saldo anterior de este cliente cambió. Recarga la página e intenta de nuevo.' }
  }
  if (saleError || !sale) {
    return { error: 'No se pudo registrar la venta. Intenta de nuevo.' }
  }

  const { error: itemsError } =
    data.items.length > 0
      ? await supabase.from('sale_items').insert(
          data.items.map((item) => ({
            sale_id: sale.id,
            product_id: item.product_id ?? null,
            description: item.description,
            quantity: item.quantity,
            unit_price: item.unit_price,
          }))
        )
      : { error: null }

  if (itemsError) {
    // Sin productos la venta no sirve; cancelarla le devuelve el saldo anterior al cliente.
    await supabase.from('sales').update({ status: 'cancelled' }).eq('id', sale.id)
    return { error: 'No se pudieron registrar los productos de la venta.' }
  }

  // El total lo calcula un trigger al insertar los productos.
  const { data: refreshedSale } = await supabase
    .from('sales')
    .select('total_amount')
    .eq('id', sale.id)
    .single()

  if (installmentCount > 1 && data.due_date) {
    const plan = buildInstallmentPlan({
      total: refreshedSale?.total_amount ?? expectedTotal,
      count: installmentCount,
      firstDueDate: data.due_date,
      frequency: data.installment_frequency,
    })
    const { error: planError } = await supabase
      .from('sale_installments')
      .insert(plan.map((item) => ({ ...item, sale_id: sale.id })))

    if (planError) {
      return { error: 'La venta se creó pero no se pudo generar el plan de cuotas.' }
    }
  }

  if (data.sale_type === 'cash') {
    const { error: paymentError } = await supabase.from('payments').insert({
      sale_id: sale.id,
      business_id: business.id,
      amount: refreshedSale?.total_amount ?? sale.total_amount,
      payment_date: data.sale_date,
      payment_method: data.payment_method,
      receipt_number: null,
      notes: null,
      deleted_at: null,
    })

    if (paymentError) {
      return { error: 'La venta se creó pero no se pudo registrar el pago de contado.' }
    }
  }

  revalidatePath('/dashboard/sales')
  revalidatePath('/dashboard')
  if (data.previous_balance > 0) {
    revalidatePath('/dashboard/clients', 'layout')
    revalidatePath('/dashboard/collections')
  }

  if (options?.skipRedirect) {
    return { success: true, id: sale.id }
  }

  redirect(`/dashboard/sales/${sale.id}`)
}

export async function cancelSaleAction(saleId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  // La migración 014 devuelve los productos al inventario al cambiar el estado.
  const { data: cancelled, error } = await supabase
    .from('sales')
    .update({ status: 'cancelled' })
    .eq('id', saleId)
    .eq('business_id', business.id)
    .in('status', ['pending', 'partial', 'overdue'])
    .select('id')

  if (error) {
    return { error: 'No se pudo cancelar la venta. Intenta de nuevo.' }
  }
  if (cancelled.length === 0) {
    return { error: 'Esta venta ya está pagada o cancelada.' }
  }

  revalidatePath('/dashboard/sales')
  revalidatePath(`/dashboard/sales/${saleId}`)
  revalidatePath('/dashboard/products')
  revalidatePath('/dashboard/clients', 'layout')
  revalidatePath('/dashboard')
  return { success: true }
}
