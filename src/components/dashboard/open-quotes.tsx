import { Initials, Row, RowList, SectionTitle } from '@/components/ui/kit'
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
    <section id="open-quotes">
      <SectionTitle href="/dashboard/quotes" linkLabel={quotes.length > VISIBLE ? `Ver las ${quotes.length}` : 'Ver cotizaciones'}>
        Cotizaciones por responder
      </SectionTitle>
      <RowList>
        {quotes.slice(0, VISIBLE).map((quote) => (
          <Row
            key={quote.id}
            href={`/dashboard/quotes/${quote.id}`}
            lead={<Initials name={quote.client_name ?? ''} className="size-11 text-sm" />}
            title={quote.client_name}
            detail={
              <>
                {quote.status === 'draft' && 'La pidió en tu catálogo · '}
                {quote.valid_until === today ? 'Vence hoy' : `Vence el ${formatDateShort(quote.valid_until!)}`}
              </>
            }
            amount={formatCurrency(quote.total_amount ?? 0, currency)}
          />
        ))}
      </RowList>
    </section>
  )
}
