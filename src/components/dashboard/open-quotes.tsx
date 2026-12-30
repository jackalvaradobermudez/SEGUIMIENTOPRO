import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency, formatDateShort } from '@/lib/utils'

type OpenQuote = {
  id: string | null
  client_name: string | null
  valid_until: string | null
  total_amount: number | null
  status: string | null
}

const VISIBLE = 3

export function OpenQuotes({ quotes, today, currency }: { quotes: OpenQuote[]; today: string; currency: string }) {
  return (
    <Card id="open-quotes">
      <CardHeader>
        <CardTitle className="text-base font-bold">Cotizaciones por responder</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 text-sm">
        <ul className="flex flex-col divide-y divide-[var(--border)]">
          {quotes.slice(0, VISIBLE).map((quote) => (
            <li key={quote.id}>
              <Link href={`/dashboard/quotes/${quote.id}`} className="flex items-center justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{quote.client_name}</span>
                  <span className="text-[var(--text-secondary)]">
                    {quote.status === 'draft' && 'Solicitud de tu catálogo · '}
                    {quote.valid_until === today ? 'Vence hoy' : `Vence el ${formatDateShort(quote.valid_until!)}`}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{formatCurrency(quote.total_amount ?? 0, currency)}</span>
              </Link>
            </li>
          ))}
        </ul>
        {quotes.length > VISIBLE && (
          <Link href="/dashboard/quotes" className="text-primary">
            Ver las {quotes.length}
          </Link>
        )}
      </CardContent>
    </Card>
  )
}
