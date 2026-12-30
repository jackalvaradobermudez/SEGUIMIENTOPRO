'use server'

import { revalidatePath } from 'next/cache'
import { createClient as createStatelessClient } from '@supabase/supabase-js'
import { authErrorMessage } from '@/lib/auth-errors'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { businessSchema } from '@/lib/validations/business'
import { changePasswordSchema } from '@/lib/validations/change-password'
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

export async function setWhatsAppAutoAction(enabled: boolean) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('whatsapp_senders')
    .update({ enabled: enabled === true, paused_at: null, paused_reason: null })
    .eq('business_id', business.id)
    .select('business_id')
  if (error || data.length === 0) return { error: 'No se pudo guardar. Intenta de nuevo.' }

  revalidatePath('/dashboard/settings')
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

/** Exige la contraseña actual: una sesión abierta en un equipo ajeno no basta para quedarse con la cuenta. */
export async function changePasswordAction(input: unknown): Promise<{ error: string } | { success: true }> {
  const parsed = changePasswordSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  const { currentPassword, newPassword } = parsed.data

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user?.email) return { error: 'Tu sesión terminó. Ingresa de nuevo.' }

  // Cliente aparte, para no tocar la sesión abierta.
  const checker = createStatelessClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error: signInError } = await checker.auth.signInWithPassword({ email: user.email, password: currentPassword })
  if (signInError) {
    return {
      error:
        signInError.code === 'invalid_credentials'
          ? 'La contraseña actual no es correcta.'
          : authErrorMessage(signInError, 'No se pudo comprobar tu contraseña actual. Intenta de nuevo.'),
    }
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword, current_password: currentPassword })
  if (error) {
    await checker.auth.signOut({ scope: 'local' })
    return { error: authErrorMessage(error, 'No se pudo cambiar la contraseña. Intenta de nuevo.') }
  }

  // Cierra también la sesión que abrió la comprobación.
  await supabase.auth.signOut({ scope: 'others' })
  return { success: true }
}
