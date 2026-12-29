'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'

const costsSchema = z
  .array(z.object({ itemId: z.string().uuid(), cost: z.number().positive('El costo debe ser mayor a 0') }))
  .min(1, 'Escribe al menos un costo')

/** Guarda el costo de los productos de una venta que quedaron sin él. */
export async function saveSaleCostsAction(saleId: string, input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = costsSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }

  const { data: sale } = await supabase
    .from('sales')
    .select('id')
    .eq('id', saleId)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .single()
  if (!sale) return { error: 'No se encontró la venta.' }

  const results = await Promise.all(
    parsed.data.map(({ itemId, cost }) =>
      supabase.from('sale_items').update({ unit_cost: cost }).eq('id', itemId).eq('sale_id', sale.id).is('unit_cost', null),
    ),
  )

  revalidatePath(`/dashboard/sales/${saleId}`)
  revalidatePath('/dashboard')
  if (results.some((r) => r.error)) return { error: 'No se pudieron guardar todos los costos. Intenta de nuevo.' }
  return { success: true }
}

/** Completa las ventas sin costo con el costo actual de cada producto. */
export async function fillMissingCostsAction() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase.rpc('fill_missing_sale_costs', { p_business_id: business.id })
  if (error) return { error: 'No se pudieron calcular los costos. Intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true, count: data }
}
