import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { QuoteForm } from '@/components/forms/quote-form'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { formatQuoteNumber, QUOTE_VALID_DAYS } from '@/lib/quotes'
import { getQuote } from '@/lib/supabase/get-quote'
import { getSaleFormOptions } from '@/lib/supabase/sale-form-options'
import { addDaysISO } from '@/lib/time'

export const metadata: Metadata = { title: 'Editar cotización — SeguimientoPro' }

export default async function EditQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { business, supabase, today, quote } = await getQuote(id)
  if (quote.saleId) redirect(`/dashboard/quotes/${id}`)
  const options = await getSaleFormOptions(supabase, business.id)

  return (
    <QuoteShell
      title={`Editar cotización ${formatQuoteNumber(quote.number)}`}
      subtitle={quote.status === 'sent' ? 'Al guardar vuelve a borrador, para que envíes la versión nueva' : undefined}
      back={{ href: `/dashboard/quotes/${id}`, label: 'Volver a la cotización', confirmLeave: true }}
    >
      <QuoteForm
        {...options}
        quoteId={id}
        businessId={business.id}
        today={today}
        currency={business.currency}
        defaultValues={{
          client_id: quote.clientId,
          valid_until: quote.validUntil < today ? addDaysISO(today, QUOTE_VALID_DAYS) : quote.validUntil,
          discount: quote.discount,
          shipping_cost: quote.shipping,
          notes: quote.notes ?? '',
          items: quote.items.map((item) => ({
            product_id: item.product_id ?? undefined,
            description: item.description,
            quantity: item.quantity,
            unit_price: item.unit_price,
          })),
        }}
      />
    </QuoteShell>
  )
}
