'use server'

import { formatQuoteNumber } from '@/lib/quotes'
import { requestSchema, type CatalogRequest } from '@/lib/public-catalog'
import { createAdminClient } from '@/lib/supabase/admin'

const ERRORS: Record<string, string> = {
  catalog_closed: 'Este catálogo ya no recibe solicitudes. Escríbele directamente a tu consultora.',
  items_changed: 'Cambió un precio o se agotó un producto. Ya actualizamos la lista: revisa tu selección y envíala de nuevo.',
  too_many: 'Ya recibimos varias solicitudes. Espera un rato o escríbele directamente a tu consultora.',
}

export type RequestResult = { number: string } | { error: string; changed?: boolean }

export async function submitCatalogRequestAction(slug: string, input: CatalogRequest): Promise<RequestResult> {
  const parsed = requestSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Revisa los datos' }
  const { requestId, name, phone, note, items, total } = parsed.data

  const { data, error } = await createAdminClient().rpc('submit_catalog_request', {
    p_slug: String(slug),
    p_request_id: requestId,
    p_name: name,
    p_phone: phone,
    p_note: note || null,
    p_items: items,
    p_expected_total: total,
  })
  if (error || data == null) {
    const known = Object.keys(ERRORS).find((code) => error?.message.includes(code))
    if (!known) console.error('[catalogo]', error?.message)
    return { error: known ? ERRORS[known] : 'No se pudo enviar. Intenta de nuevo.', changed: known === 'items_changed' }
  }
  return { number: formatQuoteNumber(data) }
}
