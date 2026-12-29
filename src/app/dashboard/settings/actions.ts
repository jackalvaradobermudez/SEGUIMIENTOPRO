'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { businessSchema } from '@/lib/validations/business'
import { goalSchema } from '@/lib/validations/goal'
import { currentYearMonth } from '@/lib/time'
import { z } from 'zod'

export async function updateBusinessAction(formData: FormData) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = businessSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description'),
    currency: formData.get('currency'),
    timezone: formData.get('timezone'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed

  const { error } = await supabase
    .from('businesses')
    .update({
      name: data.name,
      description: data.description?.trim() || null,
      currency: data.currency,
      timezone: data.timezone,
    })
    .eq('id', business.id)

  if (error) {
    return { error: 'No se pudo actualizar la información del negocio.' }
  }

  revalidatePath('/dashboard/settings')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function upsertGoalAction(formData: FormData) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = goalSchema.safeParse({
    sales_target: formData.get('sales_target'),
    collection_target: formData.get('collection_target'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed
  const { year, month } = currentYearMonth(business.timezone)

  const { data: existing } = await supabase
    .from('goals')
    .select('id')
    .eq('business_id', business.id)
    .eq('period_year', year)
    .eq('period_month', month)
    .maybeSingle()

  if (existing) {
    const { error } = await supabase
      .from('goals')
      .update({
        sales_target: data.sales_target,
        collection_target: data.collection_target,
      })
      .eq('id', existing.id)

    if (error) {
      return { error: 'No se pudo actualizar la meta del mes.' }
    }
  } else {
    const { error } = await supabase.from('goals').insert({
      business_id: business.id,
      period_year: year,
      period_month: month,
      sales_target: data.sales_target,
      collection_target: data.collection_target,
    })

    if (error) {
      return { error: 'No se pudo crear la meta del mes.' }
    }
  }

  revalidatePath('/dashboard/settings')
  revalidatePath('/dashboard')
  return { success: true }
}

const emailPreferencesSchema = z.object({
  clientAlerts: z.boolean(),
  weeklySummary: z.boolean(),
})

export async function saveEmailPreferencesAction(input: unknown) {
  const parsed = emailPreferencesSchema.safeParse(input)
  if (!parsed.success) return { error: 'Datos inválidos' }

  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('businesses')
    .update({
      email_client_alerts: parsed.data.clientAlerts,
      email_weekly_summary: parsed.data.weeklySummary,
    })
    .eq('id', business.id)
    .select('id')

  if (error || data.length === 0) {
    return { error: 'No se pudieron guardar las preferencias de correo.' }
  }

  revalidatePath('/dashboard/settings')
  return { success: true }
}

export async function changePasswordAction(newPassword: string) {
  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password: newPassword })

  if (error) {
    return {
      error: error.message.includes('different from the old')
        ? 'La nueva contraseña debe ser diferente a la actual.'
        : 'No se pudo cambiar la contraseña. Intenta de nuevo.',
    }
  }

  return { success: true }
}
