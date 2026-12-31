import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Channel } from '@/lib/reminders/plan'

/** El cliente dueño del enlace. El token es la única credencial: solo se devuelve lo que esta página muestra. */
export async function getConsentClient(token: string) {
  if (!z.uuid().safeParse(token).success) return null
  const admin = createAdminClient()

  const { data: client, error } = await admin
    .from('clients')
    .select('id, name, phone, email, business_id')
    .eq('consent_token', token)
    .is('deleted_at', null)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!client) return null

  const [business, consents, productConsent] = await Promise.all([
    admin.from('businesses').select('id, name').eq('id', client.business_id).is('deleted_at', null).maybeSingle(),
    admin.from('v_client_consents').select('channel, granted').eq('client_id', client.id),
    admin.from('v_product_consents').select('granted').eq('client_id', client.id).eq('channel', 'whatsapp').maybeSingle(),
  ])
  const failed = business.error ?? consents.error ?? productConsent.error
  if (failed) throw new Error(failed.message)
  if (!business.data) return null

  const channels = (['whatsapp', 'email'] as const)
    .map((channel: Channel) => ({
      channel,
      contact: (channel === 'whatsapp' ? client.phone : client.email)?.trim() ?? '',
      granted: consents.data!.find((c) => c.channel === channel)?.granted ?? null,
    }))
    .filter((c) => c.contact)

  const phone = client.phone?.trim()
  const products = phone ? { contact: phone, granted: productConsent.data?.granted ?? null } : null

  return { id: client.id, firstName: client.name.trim().split(/\s+/)[0], business: business.data, channels, products }
}
