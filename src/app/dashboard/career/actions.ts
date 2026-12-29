'use server'

import { revalidatePath } from 'next/cache'
import { planRankChange } from '@/lib/career'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/time'
import { formatDate } from '@/lib/utils'
import { careerSchema } from '@/lib/validations/career'

const SAVE_ERROR = 'No se pudo guardar el perfil. Intenta de nuevo.'

export async function saveCareerAction(input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = careerSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }

  const { data } = parsed
  const today = todayISO(business.timezone)
  if ([data.since, data.joined_on, data.last_active_order_on, data.circle_until].some((date) => date && date > today)) {
    return { error: 'Las fechas no pueden ser futuras.' }
  }

  // El rango va primero: si su fecha no sirve, no se guarda nada.
  if (data.company && data.rank && data.since) {
    const { data: history, error } = await supabase
      .from('rank_history')
      .select('id, rank, since')
      .eq('business_id', business.id)
      .order('since', { ascending: false })
      .limit(2)
    if (error) return { error: SAVE_ERROR }

    const change = planRankChange(history, data.rank, data.since)
    if (change.type === 'too_early') {
      return { error: `La fecha del rango debe ser después del ${formatDate(change.after)}, la de tu rango anterior.` }
    }
    if (change.type !== 'none') {
      const values = { rank: data.rank, since: data.since }
      const { data: saved, error: rankError } =
        change.type === 'update'
          ? await supabase.from('rank_history').update(values).eq('id', change.id).eq('business_id', business.id).select('id')
          : await supabase.from('rank_history').insert({ ...values, business_id: business.id }).select('id')
      if (rankError || saved.length === 0) return { error: SAVE_ERROR }
    }
  }

  // Sin compañía el negocio vuelve a ser general; el historial se conserva por si la elige otra vez.
  const { data: saved, error } = await supabase
    .from('businesses')
    .update(
      data.company
        ? {
            company: data.company,
            company_country: data.country,
            company_joined_on: data.joined_on,
            last_active_order_on: data.last_active_order_on,
            active_order_points: data.active_order_points,
            national_area: data.national_area || null,
            order_minimums: Object.fromEntries(Object.entries(data.order_minimums).filter(([, amount]) => amount != null)),
            circle_months: data.circle_months,
            circle_until: data.circle_until,
          }
        : { company: null },
    )
    .eq('id', business.id)
    .select('id')
  if (error || saved.length === 0) return { error: SAVE_ERROR }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

export async function deleteRankAction(id: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('rank_history')
    .delete()
    .eq('id', id)
    .eq('business_id', business.id)
    .select('id')
  if (error || data.length === 0) return { error: 'No se pudo quitar el rango. Recarga la página.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}
