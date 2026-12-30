'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/time'
import { memberNamesSchema, memberSchema, monthPointsSchema } from '@/lib/validations/unit'

const PAGE = '/dashboard/unit'

export async function addMembersAction(names: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = memberNamesSchema.safeParse(names)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }

  // Pegar la misma lista otra vez no duplica a nadie.
  const { data: existing, error: readError } = await supabase.from('unit_members').select('name').eq('business_id', business.id)
  if (readError) return { error: 'No se pudieron agregar. Intenta de nuevo.' }
  const taken = new Set(existing.map((m) => m.name.toLocaleLowerCase('es')))
  const fresh = parsed.data.filter((name) => !taken.has(name.toLocaleLowerCase('es')))
  if (fresh.length === 0) return { error: 'Ya están en tu unidad.' }

  const { error } = await supabase.from('unit_members').insert(fresh.map((name) => ({ name, business_id: business.id })))
  if (error) return { error: 'No se pudieron agregar. Intenta de nuevo.' }

  revalidatePath(PAGE)
  return { added: fresh.length, skipped: parsed.data.length - fresh.length }
}

export async function updateMemberAction(id: string, input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = memberSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  const { name, joined_on, last_active_month } = parsed.data
  const today = todayISO(business.timezone)
  if ([joined_on, last_active_month].some((date) => date && date > today)) return { error: 'Las fechas no pueden ser futuras.' }

  const { data, error } = await supabase
    .from('unit_members')
    .update({ name, joined_on, last_active_on: last_active_month })
    .eq('id', id)
    .eq('business_id', business.id)
    .select('id')
  if (error || data.length === 0) return { error: 'No se pudo guardar. Recarga la página.' }

  revalidatePath(PAGE)
  return { success: true }
}

export async function removeMemberAction(id: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase.from('unit_members').delete().eq('id', id).eq('business_id', business.id).select('id')
  if (error || data.length === 0) return { error: 'No se pudo quitar. Recarga la página.' }

  revalidatePath(PAGE)
  return { success: true }
}

export async function saveMonthPointsAction(input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = monthPointsSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  if (parsed.data.month > todayISO(business.timezone).slice(0, 7)) return { error: 'Ese mes aún no empieza.' }

  // Los permisos de la base solo dejan escribir puntos de las integrantes propias.
  const month = `${parsed.data.month}-01`
  const filled = parsed.data.entries.flatMap(({ member_id, points }) => (points === null ? [] : [{ member_id, month, points }]))
  const cleared = parsed.data.entries.filter((e) => e.points === null).map((e) => e.member_id)

  if (filled.length > 0) {
    const { error } = await supabase.from('unit_member_months').upsert(filled)
    if (error) return { error: 'No se pudieron guardar los puntos. Intenta de nuevo.' }
  }
  if (cleared.length > 0) {
    const { error } = await supabase.from('unit_member_months').delete().eq('month', month).in('member_id', cleared)
    if (error) return { error: 'No se pudieron borrar algunos puntos. Intenta de nuevo.' }
  }

  revalidatePath(PAGE)
  return { success: true }
}

const ACCEPT_ERRORS: Record<string, string> = {
  unit_invite_invalid: 'Esta invitación ya se usó o fue retirada. Pídele otra a tu directora.',
  unit_own_invite: 'Esta invitación es tuya: envíasela a la consultora.',
  unit_already_sharing: 'Ya compartes tu actividad con otra directora. Deja de compartir desde tu Perfil de consultora y vuelve a abrir la invitación.',
}

export async function acceptInviteAction(token: string, consentText: string) {
  await getActiveBusiness()
  const supabase = await createClient()
  if (!z.uuid().safeParse(token).success) return { error: ACCEPT_ERRORS.unit_invite_invalid }

  const { error } = await supabase.rpc('accept_unit_invite', { p_token: token, p_consent_text: consentText.slice(0, 1000) })
  if (error) {
    const known = Object.keys(ACCEPT_ERRORS).find((code) => error.message.includes(code))
    return { error: known ? ACCEPT_ERRORS[known] : 'No se pudo aceptar. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard', 'layout')
  redirect('/dashboard/career')
}

export async function leaveUnitAction() {
  await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase.rpc('leave_unit')
  if (error) return { error: 'No se pudo dejar de compartir. Intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}
