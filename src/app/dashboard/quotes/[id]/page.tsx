import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRightLeft, Pencil, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { QuoteLines, SummaryRow } from '@/components/quotes/quote-lines'
import { QuoteCard, QuoteShell } from '@/components/quotes/quote-shell'
import { QuoteStatusBadge } from '@/components/quotes/quote-status-badge'
import { QuoteStatusButton } from '@/components/quotes/quote-status-button'
import { formatQuoteNumber } from '@/lib/quotes'
import { getQuote } from '@/lib/supabase/get-quote'
import { formatCurrency, formatDate } from '@/lib/utils'

export const metadata: Metadata = { title: 'Cotización — SeguimientoPro' }

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { business, quote } = await getQuote(id)
  const base = `/dashboard/quotes/${id}`
  const isOpen = !quote.saleId && quote.status !== 'rejected'
  const profit = quote.cost == null ? null : quote.total - quote.cost
  const priceWithoutShipping = quote.total - quote.shipping

  return (
    <QuoteShell
      title={`Cotización ${formatQuoteNumber(quote.number)}`}
      subtitle={
        <>
          <Link href={`/dashboard/clients/${quote.clientId}`} className="text-primary">
            {quote.clientName}
          </Link>
          {isOpen && ` · ${quote.status === 'expired' ? 'Venció' : 'Vence'} el ${formatDate(quote.validUntil)}`}{' '}
          <QuoteStatusBadge status={quote.status} />
        </>
      }
      back={{ href: '/dashboard/quotes', label: 'Cotizaciones' }}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
          <QuoteCard title="Productos">
            <QuoteLines quote={quote} currency={business.currency} />
          </QuoteCard>
          {quote.request && (
            <QuoteCard title="Llegó de tu catálogo" id="quote-request">
              <p>
                {quote.request.name} pidió estos productos
                {quote.clientPhone && ` con el teléfono ${quote.clientPhone}`}. Confirma con tu clienta antes de cobrar.
              </p>
              {quote.request.name.trim().toLowerCase() !== quote.clientName.trim().toLowerCase() && (
                <p>Ese teléfono ya era de {quote.clientName}, por eso quedó a su nombre.</p>
              )}
              {quote.request.note && <p className="whitespace-pre-line rounded-lg bg-slate-100 p-3">«{quote.request.note}»</p>}
            </QuoteCard>
          )}
          {quote.notes && (
            <QuoteCard title="Notas para el cliente">
              <p className="whitespace-pre-line">{quote.notes}</p>
            </QuoteCard>
          )}
        </div>

        <div className="flex flex-col gap-6">
          {/* Convertida, la ganancia real está en la venta. */}
          {!quote.saleId && (
            <QuoteCard title="Solo para ti" id="quote-profit">
              {profit == null || quote.cost == null ? (
                <p className="text-[var(--text-secondary)]">
                  Falta el costo de algún producto, así que no podemos calcular tu ganancia. Agrégalo en{' '}
                  <Link href="/dashboard/products" className="text-primary">Precios y costos</Link>.
                </p>
              ) : (
                <>
                  <SummaryRow
                    label={quote.shipping > 0 ? 'Costo y envío' : 'Costo de los productos'}
                    value={formatCurrency(quote.cost, business.currency)}
                  />
                  <SummaryRow
                    label={profit < 0 ? 'Pérdida' : 'Tu ganancia'}
                    value={`${formatCurrency(Math.abs(profit), business.currency)} · ${Math.round((Math.abs(profit) / priceWithoutShipping) * 100)} %`}
                  />
                </>
              )}
              <p className="text-xs text-[var(--text-secondary)]">Tu cliente no ve esta información.</p>
            </QuoteCard>
          )}

          <div className="flex flex-col gap-3">
            {quote.saleId && (
              <Button size="lg" className="w-full" nativeButton={false} render={<Link href={`/dashboard/sales/${quote.saleId}`} />} id="quote-sale-link">
                Ver la venta
              </Button>
            )}
            {isOpen && (
              <>
                <Button size="lg" className="w-full" nativeButton={false} render={<Link href={`${base}/convert`} />} id="convert-quote-link">
                  <ArrowRightLeft /> Convertir en venta
                </Button>
                <Button variant="outline" className="h-12 w-full" nativeButton={false} render={<Link href={`${base}/share`} />} id="share-quote-link">
                  <Send /> Enviar al cliente
                </Button>
                <Button variant="outline" className="h-12 w-full" nativeButton={false} render={<Link href={`${base}/edit`} />} id="edit-quote-link">
                  <Pencil /> Editar
                </Button>
                <QuoteStatusButton quoteId={id} status="rejected" label="Marcar como no aceptada" done="Cotización marcada como no aceptada" />
              </>
            )}
            {quote.status === 'rejected' && (
              <QuoteStatusButton quoteId={id} status="draft" label="Reabrir cotización" done="Cotización reabierta" />
            )}
          </div>
        </div>
      </div>
    </QuoteShell>
  )
}
