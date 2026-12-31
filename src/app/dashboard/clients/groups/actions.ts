'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { clientGroupSchema } from '@/lib/validations/group'

export async function createGroupAction(formData: FormData) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = clientGroupSchema.safeParse({
    name: formData.get('name'),
    discount_percent: formData.get('discount_percent'),
    credit_days: formData.get('credit_days'),
    shipping_cost: formData.get('shipping_cost'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed

  const { error } = await supabase
    .from('client_groups')
    .insert({
      business_id: business.id,
      name: data.name,
      discount_percent: data.discount_percent,
      credit_days: data.credit_days,
      shipping_cost: data.shipping_cost,
      deleted_at: null,
    })

  if (error) {
    return { error: 'No se pudo crear el grupo. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/clients/groups')
  revalidatePath('/dashboard/clients')
  redirect('/dashboard/clients/groups')
}

export async function updateGroupAction(groupId: string, formData: FormData) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = clientGroupSchema.safeParse({
    name: formData.get('name'),
    discount_percent: formData.get('discount_percent'),
    credit_days: formData.get('credit_days'),
    shipping_cost: formData.get('shipping_cost'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed

  const { error } = await supabase
    .from('client_groups')
    .update({
      name: data.name,
      discount_percent: data.discount_percent,
      credit_days: data.credit_days,
      shipping_cost: data.shipping_cost,
    })
    .eq('id', groupId)
    .eq('business_id', business.id)

  if (error) {
    return { error: 'No se pudo actualizar el grupo. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/clients/groups')
  revalidatePath(`/dashboard/clients/groups/${groupId}`)
  revalidatePath('/dashboard/clients')
  // Sin redirect: el formulario ya está en esta misma ruta y no se desmontaría.
  return { success: true }
}

export async function deleteGroupAction(groupId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase
    .from('client_groups')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', groupId)
    .eq('business_id', business.id)

  if (error) {
    return { error: 'No se pudo eliminar el grupo. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/clients/groups')
  revalidatePath('/dashboard/clients')
  return { success: true }
}
