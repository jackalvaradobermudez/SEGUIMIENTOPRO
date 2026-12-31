'use server'

import { revalidatePath } from 'next/cache'
import { consentText, productConsentText } from '@/lib/reminders/consent'
import { createAdminClient } from '@/lib/supabase/admin'
import { getConsentClient } from './get-client'

export type ConsentState = { saved?: boolean; error?: string }

export async function saveConsentAction(token: string, _state: ConsentState, form: FormData): Promise<ConsentState> {
  try {
    const client = await getConsentClient(token)
    if (!client) return { error: 'Este enlace ya no es válido.' }

    const chosen = form.getAll('channel')
    const base = { business_id: client.business.id, client_id: client.id, source: 'client_link' }
    const changes = client.channels
      .map((c) => ({ ...c, next: chosen.includes(c.channel) }))
      .filter((c) => c.next !== c.granted)
      .map((c) => ({
        ...base,
        purpose: 'payments',
        channel: c.channel as string,
        granted: c.next,
        contact: c.contact,
        consent_text: consentText(client.business.name),
      }))

    const wantsProducts = form.has('products')
    if (client.products && wantsProducts !== client.products.granted) {
      changes.push({
        ...base,
        purpose: 'products',
        channel: 'whatsapp',
        granted: wantsProducts,
        contact: client.products.contact,
        consent_text: productConsentText(client.business.name),
      })
    }

    if (changes.length > 0) {
      const { error } = await createAdminClient().from('contact_consents').insert(changes)
      if (error) throw new Error(error.message)
    }
    revalidatePath(`/autorizar/${token}`)
    return { saved: true }
  } catch (error) {
    console.error('[autorizar]', error instanceof Error ? error.message : error)
    return { error: 'No se pudo guardar. Intenta de nuevo.' }
  }
}
