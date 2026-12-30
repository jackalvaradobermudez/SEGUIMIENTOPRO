'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'

const movementSchema = z.object({
  productId: z.string().uuid(),
  type: z.enum(['entrada', 'salida']),
  reason: z.enum(['compra', 'venta', 'pedido', 'muestra', 'regalo', 'uso_personal', 'perdida', 'ajuste']),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor a 0'),
  notes: z.string().max(300).optional().or(z.literal('')),
})

export async function registerInventoryMovementAction(input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = movementSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }
  const { data } = parsed

  const { data: product } = await supabase
    .from('products')
    .select('id')
    .eq('id', data.productId)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .single()

  if (!product) {
    return { error: 'Producto no encontrado.' }
  }

  const { error } = await supabase.from('inventory_movements').insert({
    business_id: business.id,
    product_id: data.productId,
    type: data.type,
    reason: data.reason,
    quantity: data.quantity,
    notes: data.notes?.trim() || null,
  })

  if (error) {
    if (error.message.includes('No hay suficiente stock')) {
      return { error: 'No hay suficiente stock para registrar esta salida.' }
    }
    return { error: 'No se pudo registrar el movimiento. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/inventory')
  revalidatePath('/dashboard/products')
  return { success: true }
}

export async function reconcileStockAction(productId: string, counted: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = z.coerce.number().min(0, 'La cantidad contada no puede ser negativa').safeParse(counted)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Cantidad no válida' }
  }

  const { data: product } = await supabase
    .from('products')
    .select('id, stock')
    .eq('id', productId)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .single()

  if (!product) {
    return { error: 'Producto no encontrado.' }
  }

  const current = product.stock ?? 0
  const diff = parsed.data - current

  if (Math.abs(diff) < 0.0001) {
    return { info: 'El conteo coincide con el stock registrado. No hay nada que ajustar.' }
  }

  const type = diff > 0 ? 'entrada' : 'salida'
  const { error } = await supabase.from('inventory_movements').insert({
    business_id: business.id,
    product_id: productId,
    type,
    reason: 'ajuste',
    quantity: Math.abs(diff),
    notes: 'Conteo físico',
  })

  if (error) {
    return { error: 'No se pudo ajustar el inventario. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/inventory')
  revalidatePath('/dashboard/products')
  return { success: true, adjusted: diff, type }
}
