'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { parseBirthday } from '@/lib/birthday'
import { splitClients } from '@/lib/import-duplicates'
import { fetchAll } from '@/lib/supabase/fetch-all'
import { OPEN_SALE_STATUSES } from '@/lib/sale-status'
import { formatCurrency } from '@/lib/utils'
import { clientSchema } from '@/lib/validations/client'
import { checkClientLimit, FREE_PLAN_LIMITS, planLimitMessage } from '@/lib/plan-limits'

function toNullable(value: string) {
  return value.trim() === '' ? null : value.trim()
}

export async function createClientAction(formData: FormData, options?: { skipRedirect?: boolean; id?: string }) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  // Con id propio, repetir el intento tras un corte de conexión devuelve el mismo cliente en vez de duplicarlo.
  const id = options?.id === undefined ? undefined : z.uuid().safeParse(options.id).data
  if (options?.id !== undefined && !id) return { error: 'Datos inválidos' }
  if (id) {
    const { data: saved } = await supabase
      .from('clients')
      .select('id')
      .eq('id', id)
      .eq('business_id', business.id)
      .maybeSingle()
    if (saved) {
      revalidatePath('/dashboard/clients')
      return { success: true, id: saved.id }
    }
  }

  const limitError = await checkClientLimit(supabase, business)
  if (limitError) return limitError

  const parsed = clientSchema.safeParse({
    name: formData.get('name'),
    phone: formData.get('phone'),
    email: formData.get('email'),
    address: formData.get('address'),
    company: formData.get('company'),
    id_number: formData.get('id_number'),
    birthday: formData.get('birthday'),
    notes: formData.get('notes'),
    group_id: formData.get('group_id'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed

  const { data: client, error } = await supabase
    .from('clients')
    .insert({
      id,
      business_id: business.id,
      name: data.name,
      phone: toNullable(data.phone ?? ''),
      email: toNullable(data.email ?? ''),
      address: toNullable(data.address ?? ''),
      company: toNullable(data.company ?? ''),
      id_number: toNullable(data.id_number ?? ''),
      birthday: toNullable(data.birthday ?? ''),
      notes: toNullable(data.notes ?? ''),
      group_id: toNullable(data.group_id ?? ''),
      tags: null,
      deleted_at: null,
    })
    .select('id')
    .single()

  if (error || !client) {
    return { error: planLimitMessage(error) ?? 'No se pudo crear el cliente. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/clients')

  if (options?.skipRedirect) {
    return { success: true, id: client.id }
  }

  redirect('/dashboard/clients')
}

export async function updateClientAction(clientId: string, formData: FormData) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = clientSchema.safeParse({
    name: formData.get('name'),
    phone: formData.get('phone'),
    email: formData.get('email'),
    address: formData.get('address'),
    company: formData.get('company'),
    id_number: formData.get('id_number'),
    birthday: formData.get('birthday'),
    notes: formData.get('notes'),
    group_id: formData.get('group_id'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed

  const { error } = await supabase
    .from('clients')
    .update({
      name: data.name,
      phone: toNullable(data.phone ?? ''),
      email: toNullable(data.email ?? ''),
      address: toNullable(data.address ?? ''),
      company: toNullable(data.company ?? ''),
      id_number: toNullable(data.id_number ?? ''),
      birthday: toNullable(data.birthday ?? ''),
      notes: toNullable(data.notes ?? ''),
      group_id: toNullable(data.group_id ?? ''),
    })
    .eq('id', clientId)
    .eq('business_id', business.id)

  if (error) {
    return { error: 'No se pudo actualizar el cliente. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/clients')
  revalidatePath(`/dashboard/clients/${clientId}`)
  // Sin redirect: el formulario ya está en esta misma ruta y no se desmontaría.
  return { success: true }
}

export async function deleteClientAction(clientId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: openSales, error: debtError } = await supabase
    .from('sales')
    .select('balance')
    .eq('client_id', clientId)
    .eq('business_id', business.id)
    .in('status', OPEN_SALE_STATUSES)
    .gt('balance', 0)
    .is('deleted_at', null)
  if (debtError) {
    return { error: 'No se pudo revisar si el cliente tiene deuda. Intenta de nuevo.' }
  }
  if (openSales.length > 0) {
    const debt = openSales.reduce((sum, sale) => sum + (sale.balance ?? 0), 0)
    return {
      error: `Este cliente debe ${formatCurrency(debt, business.currency)}. Registra el pago o cancela la venta antes de eliminarlo.`,
    }
  }

  const { error } = await supabase
    .from('clients')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', clientId)
    .eq('business_id', business.id)

  if (error) {
    return { error: 'No se pudo eliminar el cliente. Intenta de nuevo.' }
  }

  // La redirección la maneja el componente cliente (handleDelete → router.push)
  revalidatePath('/dashboard/clients')
  return { success: true }
}

export async function bulkCreateClientsAction(input: Array<{
  name: string
  phone?: string | null
  email?: string | null
  address?: string | null
  company?: string | null
  id_number?: string | null
  birthday?: string | null
  notes?: string | null
}>) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const existing = await fetchAll((from, to) =>
    supabase
      .from('clients')
      .select('name, phone, email, id_number')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .order('id')
      .range(from, to),
  )
  if (!existing) return { error: 'No se pudieron leer tus clientes. No se importó nada; intenta de nuevo.' }
  const { fresh: clients, repeated } = splitClients(input, existing)
  const summary = { success: true, count: clients.length, repeated: repeated.map((client) => client.name) }
  if (clients.length === 0) return summary

  if (business.plan !== 'pro') {
    if (existing.length + clients.length > FREE_PLAN_LIMITS.clients) {
      const remaining = Math.max(FREE_PLAN_LIMITS.clients - existing.length, 0)
      return {
        error: `El plan Gratis permite hasta ${FREE_PLAN_LIMITS.clients} clientes. Te quedan ${remaining} disponibles — actualiza a PRO en Configuración → Plan para importar sin límite.`,
      }
    }
  }

  const badBirthday = clients.find((client) => client.birthday?.trim() && !parseBirthday(client.birthday))
  if (badBirthday) {
    return { error: `La fecha de nacimiento de ${badBirthday.name} no es válida. Escríbela como día/mes/año.` }
  }

  // Mapeamos los clientes para insertarlos en Supabase
  const rows = clients.map((client) => ({
    business_id: business.id,
    name: client.name,
    phone: client.phone ? client.phone.trim() : null,
    email: client.email ? client.email.trim() : null,
    address: client.address ? client.address.trim() : null,
    company: client.company ? client.company.trim() : null,
    id_number: client.id_number ? client.id_number.trim() : null,
    birthday: client.birthday ? parseBirthday(client.birthday) : null,
    notes: client.notes ? client.notes.trim() : null,
    tags: null,
    deleted_at: null,
  }))

  const { error } = await supabase.from('clients').insert(rows)

  if (error) {
    console.error('Error inserting clients:', error)
    return { error: planLimitMessage(error) ?? 'Ocurrió un error al guardar los clientes en la base de datos.' }
  }

  revalidatePath('/dashboard/clients')
  return summary
}
