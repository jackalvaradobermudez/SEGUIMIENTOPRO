'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { MAX_LINES } from '@/lib/catalog-cart'

const NOT_TRACKED = 'Este producto no lleva control de existencias. Actívalo en Productos, «Editar», con la casilla «Controlar inventario».'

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
    .select('id, track_stock')
    .eq('id', data.productId)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .single()

  if (!product) {
    return { error: 'Producto no encontrado.' }
  }
  if (!product.track_stock) return { error: NOT_TRACKED }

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

  revalidatePath('/dashboard/inventory', 'layout')
  revalidatePath('/dashboard/products')
  return { success: true }
}

const countsSchema = z
  .array(z.object({ productId: z.uuid(), counted: z.number().int().min(0) }))
  .min(1)
  .max(MAX_LINES)

/** Ajusta de una vez todo lo contado con la cámara. Si algo falla no cambia nada. */
export async function reconcileCountsAction(input: { productId: string; counted: number }[]) {
  const parsed = countsSchema.safeParse(input)
  if (!parsed.success) return { error: 'Revisa las cantidades contadas.' }
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: products, error: readError } = await supabase
    .from('products')
    .select('id, stock')
    .eq('business_id', business.id)
    .eq('track_stock', true)
    .is('deleted_at', null)
    .in('id', parsed.data.map((c) => c.productId))
  if (readError) return { error: 'No se pudo leer tu inventario. Intenta de nuevo.' }

  const stockById = new Map(products.map((p) => [p.id, Number(p.stock ?? 0)]))
  const movements = parsed.data.flatMap(({ productId, counted }) => {
    const diff = counted - (stockById.get(productId) ?? counted)
    if (diff === 0) return []
    return {
      business_id: business.id,
      product_id: productId,
      type: diff > 0 ? 'entrada' : 'salida',
      reason: 'ajuste',
      quantity: Math.abs(diff),
      notes: 'Conteo con cámara',
    }
  })
  if (movements.length > 0) {
    const { error } = await supabase.from('inventory_movements').insert(movements)
    if (error) return { error: 'No se pudo ajustar el inventario. No cambió nada; intenta de nuevo.' }
  }

  revalidatePath('/dashboard/inventory', 'layout')
  revalidatePath('/dashboard/products')
  return { adjusted: movements.length }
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
    .select('id, stock, track_stock')
    .eq('id', productId)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .single()

  if (!product) {
    return { error: 'Producto no encontrado.' }
  }
  if (!product.track_stock) return { error: NOT_TRACKED }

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

  revalidatePath('/dashboard/inventory', 'layout')
  revalidatePath('/dashboard/products')
  return { success: true, adjusted: diff, type }
}

/** Desde cuántas unidades avisar que toca reponer. Con 0 no avisa. */
export async function setStockMinimumAction(productId: string, minimum: unknown) {
  const parsed = z.object({ productId: z.uuid(), minimum: z.coerce.number().int().min(0).max(9999) }).safeParse({ productId, minimum })
  if (!parsed.success) return { error: 'Escribe un número entero, desde 0.' }
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('products')
    .update({ stock_minimum: parsed.data.minimum })
    .eq('id', parsed.data.productId)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .select('id')
  if (error || data.length === 0) return { error: 'No se pudo guardar el mínimo. Intenta de nuevo.' }

  revalidatePath('/dashboard/inventory', 'layout')
  revalidatePath('/dashboard/products')
  return { success: true }
}
