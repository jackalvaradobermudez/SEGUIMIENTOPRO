import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { QuoteLines } from '@/components/quotes/quote-lines'
import { QuoteCard, QuoteShell } from '@/components/quotes/quote-shell'
import { buildQuoteMessage, formatQuoteNumber } from '@/lib/quotes'
import { getQuote } from '@/lib/supabase/get-quote'
import { formatDate } from '@/lib/utils'
import { ShareActions } from './share-actions'

export const metadata: Metadata = { title: 'Enviar cotización — SeguimientoPro' }

export default async function ShareQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { business, quote } = await getQuote(id)
  if (quote.saleId || quote.status === 'rejected') redirect(`/dashboard/quotes/${id}`)

  const message = buildQuoteMessage({ ...quote, currency: business.currency })

  return (
    <QuoteShell
      title={`Lo que recibe ${quote.clientName}`}
      subtitle="Sin tu costo ni tu ganancia"
      back={{ href: `/dashboard/quotes/${id}`, label: 'Volver a la cotización' }}
    >
      <div className="flex max-w-xl flex-col gap-6">
        {quote.status === 'expired' && (
          <p className="rounded-xl bg-[var(--warning-soft)] p-3 text-sm">
            Esta cotización venció el {formatDate(quote.validUntil)}. Edítala para darle una fecha nueva antes de enviarla.
          </p>
        )}
        <p id="quote-message" className="rounded-[18px_18px_4px_18px] bg-[#E4F6DF] px-4 py-3.5 text-[15px] leading-relaxed whitespace-pre-line text-slate-900">
          {message}
        </p>
        <QuoteCard>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 className="text-base font-bold">Cotización {formatQuoteNumber(quote.number)}</h2>
            <span className="text-[var(--text-secondary)]">{formatDate(quote.date)}</span>
          </div>
          <p className="text-[var(--text-secondary)]">{business.name}</p>
          <QuoteLines quote={quote} currency={business.currency} />
          {quote.notes && <p className="whitespace-pre-line">{quote.notes}</p>}
          <p className="text-[var(--text-secondary)]">Precios válidos hasta el {formatDate(quote.validUntil)}.</p>
        </QuoteCard>
        <ShareActions
          quoteId={id}
          sent={quote.status === 'sent'}
          expired={quote.status === 'expired'}
          phone={quote.clientPhone}
          message={message}
          pdf={{
            businessName: business.name,
            currency: business.currency,
            clientName: quote.clientName,
            number: quote.number,
            date: quote.date,
            validUntil: quote.validUntil,
            discount: quote.discount,
            shipping: quote.shipping,
            total: quote.total,
            notes: quote.notes,
            items: quote.items.map(({ description, quantity, unit_price }) => ({ description, quantity, unit_price })),
          }}
        />
      </div>
    </QuoteShell>
  )
}
