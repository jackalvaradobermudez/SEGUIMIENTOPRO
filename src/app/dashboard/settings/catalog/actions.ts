'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const price = z.number().positive().max(1e9)
const points = z.number().min(0).max(1e6).nullable()
const ids = z.array(z.string().uuid()).max(3000)

const listSchema = z.object({
  updates: z
    .array(z.object({ id: z.string().uuid(), old_price: z.number(), old_points: z.number().nullable(), price, points }))
    .max(3000),
  added: z
    .array(
      z.object({
        sku: z.string().trim().min(1).max(30),
        name: z.string().trim().min(2, 'Un producto nuevo no tiene nombre.').max(150, 'Un nombre pasa de 150 letras.'),
        category: z.string().trim().max(50).nullable(),
        price,
        points,
      }),
    )
    .max(3000),
  left: ids,
  back: ids,
})

export type ApprovedList = z.infer<typeof listSchema>

const ERRORS: Record<string, string> = {
  not_allowed: 'Tu cuenta no puede cambiar el catálogo.',
  catalog_changed: 'El catálogo cambió después de la vista previa. Recarga la página y vuelve a cargar los archivos.',
}

/** Aplica lo aprobado en la vista previa. La base de datos comprueba quién puede hacerlo. */
export async function applyCatalogListAction(input: ApprovedList): Promise<{ error: string } | { success: true }> {
  const parsed = listSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'La lista no es válida.' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('apply_catalog_list', {
    p_updates: parsed.data.updates,
    p_added: parsed.data.added,
    p_left: parsed.data.left,
    p_back: parsed.data.back,
  })
  if (error) {
    const known = Object.keys(ERRORS).find((code) => error.message.includes(code))
    return { error: known ? ERRORS[known] : 'No se pudo aplicar la lista. No cambió nada; intenta de nuevo.' }
  }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}
