import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getQuoteStatus } from '@/lib/quotes'
import { todayISO } from '@/lib/time'
import { QuotesList } from './quotes-list'

export const metadata: Metadata = { title: 'Cotizaciones — SeguimientoPro' }

export default async function QuotesPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const today = todayISO(business.timezone)

  const { data, error } = await supabase
    .from('v_quotes')
    .select('id, quote_number, client_name, valid_until, status, total_amount, request_id')
    .eq('business_id', business.id)
    .order('quote_number', { ascending: false })

  const quotes = (data ?? []).map((q) => ({
    id: q.id!,
    number: q.quote_number!,
    clientName: q.client_name ?? 'Cliente',
    validUntil: q.valid_until!,
    status: getQuoteStatus(q.status, q.valid_until, today),
    total: Number(q.total_amount),
    isRequest: q.request_id != null,
  }))

  return <QuotesList quotes={quotes} failed={!!error} currency={business.currency} />
}
