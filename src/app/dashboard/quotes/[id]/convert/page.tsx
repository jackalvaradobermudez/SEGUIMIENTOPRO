import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { checkQuoteItems, formatQuoteNumber } from '@/lib/quotes'
import { getQuote } from '@/lib/supabase/get-quote'
import { addDaysISO } from '@/lib/time'
import { ConvertForm } from './convert-form'

export const metadata: Metadata = { title: 'Convertir en venta — SeguimientoPro' }

export default async function ConvertQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { business, supabase, today, quote } = await getQuote(id)
  if (quote.saleId || quote.status === 'rejected') redirect(`/dashboard/quotes/${id}`)

  const productIds = quote.items.flatMap((item) => item.product_id ?? [])
  const [{ data: products }, { data: client }] = await Promise.all([
    supabase.from('products').select('id, default_price, track_stock, stock').in('id', productIds),
    supabase.from('clients').select('group_id').eq('id', quote.clientId).maybeSingle(),
  ])
  const { data: group } = client?.group_id
    ? await supabase.from('client_groups').select('credit_days').eq('id', client.group_id).is('deleted_at', null).maybeSingle()
    : { data: null }

  return (
    <QuoteShell
      title="Convertir en venta"
      subtitle={`Los productos y precios vienen de la cotización ${formatQuoteNumber(quote.number)}`}
      back={{ href: `/dashboard/quotes/${id}`, label: 'Volver a la cotización', confirmLeave: true }}
    >
      <ConvertForm
        quoteId={id}
        clientName={quote.clientName}
        total={quote.total}
        expiredOn={quote.status === 'expired' ? quote.validUntil : null}
        checks={checkQuoteItems(quote.items, products ?? [])}
        today={today}
        firstDueDate={addDaysISO(today, group?.credit_days || 15)}
        currency={business.currency}
      />
    </QuoteShell>
  )
}
