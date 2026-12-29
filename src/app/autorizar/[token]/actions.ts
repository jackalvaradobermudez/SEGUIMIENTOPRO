'use server'

import { revalidatePath } from 'next/cache'
import { consentText } from '@/lib/reminders/consent'
import { createAdminClient } from '@/lib/supabase/admin'
import { getConsentClient } from './get-client'

export type ConsentState = { saved?: boolean; error?: string }

export async function saveConsentAction(token: string, _state: ConsentState, form: FormData): Promise<ConsentState> {
  try {
    const client = await getConsentClient(token)
    if (!client) return { error: 'Este enlace ya no es válido.' }

    const chosen = form.getAll('channel')
    const changes = client.channels
      .map((c) => ({ ...c, next: chosen.includes(c.channel) }))
      .filter((c) => c.next !== c.granted)

    if (changes.length > 0) {
      const { error } = await createAdminClient()
        .from('contact_consents')
        .insert(
          changes.map((c) => ({
            business_id: client.business.id,
            client_id: client.id,
            channel: c.channel,
            granted: c.next,
            source: 'client_link',
            contact: c.contact,
            consent_text: consentText(client.business.name),
          })),
        )
      if (error) throw new Error(error.message)
    }
    revalidatePath(`/autorizar/${token}`)
    return { saved: true }
  } catch (error) {
    console.error('[autorizar]', error instanceof Error ? error.message : error)
    return { error: 'No se pudo guardar. Intenta de nuevo.' }
  }
}
