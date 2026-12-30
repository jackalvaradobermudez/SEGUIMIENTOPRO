import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getQuoteStatus } from '@/lib/quotes'
import { todayISO } from '@/lib/time'

/** Cotización del negocio activo con sus productos, o 404. */
export async function getQuote(id: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const [{ data: row }, { data: items }] = await Promise.all([
    supabase.from('v_quotes').select('*').eq('id', id).eq('business_id', business.id).maybeSingle(),
    supabase.from('quote_items').select('*').eq('quote_id', id).order('position', { ascending: true }),
  ])
  if (!row) notFound()

  const today = todayISO(business.timezone)
  // Las columnas de una vista siempre se tipan como opcionales; aquí solo pueden faltar las marcadas con null.
  const quote = {
    id,
    clientId: row.client_id!,
    clientName: row.client_name ?? 'Cliente',
    clientPhone: row.client_phone,
    number: row.quote_number!,
    date: row.quote_date!,
    validUntil: row.valid_until!,
    status: getQuoteStatus(row.status, row.valid_until, today),
    discount: Number(row.discount),
    shipping: Number(row.shipping_cost),
    notes: row.notes,
    saleId: row.sale_id,
    request: row.request_id ? { name: row.request_name ?? '', note: row.request_note } : null,
    total: Number(row.total_amount),
    cost: row.cost,
    items: items ?? [],
  }
  return { business, supabase, today, quote }
}

export type Quote = Awaited<ReturnType<typeof getQuote>>['quote']
