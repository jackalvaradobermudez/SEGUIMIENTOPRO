'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ClipboardList, Plus } from 'lucide-react'
import { FilterPills } from '@/components/dashboard/filter-pills'
import { Pagination } from '@/components/dashboard/pagination'
import { Initials, Row, RowList, SearchField } from '@/components/ui/kit'
import { QuoteStatusBadge } from '@/components/quotes/quote-status-badge'
import { formatQuoteNumber, type QuoteStatus } from '@/lib/quotes'
import { formatCurrency, formatDateNear } from '@/lib/utils'

const PAGE_SIZE = 10

const FILTERS: { key: QuoteStatus | 'all' | 'request'; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'request', label: 'Solicitudes nuevas' },
  { key: 'sent', label: 'Enviadas' },
  { key: 'draft', label: 'Borradores' },
  { key: 'accepted', label: 'Aceptadas' },
  { key: 'expired', label: 'Vencidas' },
  { key: 'rejected', label: 'No aceptadas' },
]

type QuoteRow = {
  id: string
  number: number
  clientName: string
  validUntil: string
  status: QuoteStatus
  total: number
  /** La pidió una clienta desde el catálogo compartido. */
  isRequest: boolean
}

/** Al enviarla, convertirla o descartarla deja de ser nueva. */
const matches = (quote: QuoteRow, filter: string) =>
  filter === 'all' || (filter === 'request' ? quote.isRequest && quote.status === 'draft' : quote.status === filter)

export function QuotesList({ quotes, failed, currency }: { quotes: QuoteRow[]; failed: boolean; currency: string }) {
  const [status, setStatus] = useState('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const search = query.trim().toLowerCase()
  const filtered = quotes.filter(
    (q) =>
      matches(q, status) &&
      `${q.clientName} ${formatQuoteNumber(q.number)}`.toLowerCase().includes(search),
  )
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)))
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cotizaciones</h1>
          <p className="page-subtitle">Envía precios y, si te dicen que sí, pásalos a venta</p>
        </div>
        {!failed && (
          <div className="header-quick-links">
            <Link href="/dashboard/quotes/new" className="quick-link is-primary" id="new-quote-button">
              <Plus size={16} />
              Nueva cotización
            </Link>
          </div>
        )}
      </div>

      {quotes.length === 0 ? (
        <div className="empty-placeholder">
          <ClipboardList size={32} color="var(--text-subtle)" />
          {failed ? (
            <p>No pudimos cargar tus cotizaciones. Intenta de nuevo en unos minutos.</p>
          ) : (
            <>
              <p>Aún no tienes cotizaciones. Cotizar no descuenta existencias.</p>
              <Link href="/dashboard/quotes/new" className="placeholder-cta">
                Crear mi primera cotización
              </Link>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3">
            <SearchField
              id="quotes-search"
              label="Buscar cotización"
              placeholder="Busca un cliente o número"
              value={query}
              onChange={(value) => { setQuery(value); setPage(1) }}
            />
            <FilterPills
              label="Estado de la cotización"
              options={FILTERS.map((f) => ({ ...f, count: quotes.filter((q) => matches(q, f.key)).length }))}
              active={status}
              onChange={(key) => { setStatus(key); setPage(1) }}
            />
          </div>

          {rows.length === 0 ? (
            <p className="py-6 text-center text-[var(--text-secondary)]">No hay cotizaciones que coincidan con tu búsqueda.</p>
          ) : (
            <>
              <RowList id="quotes-list">
                {rows.map((quote) => (
                  <Row
                    key={quote.id}
                    href={`/dashboard/quotes/${quote.id}`}
                    lead={<Initials name={quote.clientName} className="size-11 text-sm" />}
                    title={quote.clientName}
                    detail={
                      <>
                        <span className="block">
                          {formatQuoteNumber(quote.number)}
                          {(quote.status === 'draft' || quote.status === 'sent') && ` · Vence el ${formatDateNear(quote.validUntil)}`}
                          {quote.status === 'expired' && ` · Venció el ${formatDateNear(quote.validUntil)}`}
                        </span>
                        {quote.isRequest && <span className="block">Llegó de tu catálogo</span>}
                      </>
                    }
                    amount={formatCurrency(quote.total, currency)}
                    note={<QuoteStatusBadge status={quote.status} />}
                  />
                ))}
              </RowList>
              <Pagination current={currentPage} total={filtered.length} pageSize={PAGE_SIZE} onChange={setPage} noun="cotizaciones" />
            </>
          )}
        </>
      )}
    </div>
  )
}
