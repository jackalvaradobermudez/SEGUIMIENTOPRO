'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ClipboardList, Plus, Search } from 'lucide-react'
import { FilterPills } from '@/components/dashboard/filter-pills'
import { Pagination } from '@/components/dashboard/pagination'
import { QuoteStatusBadge } from '@/components/quotes/quote-status-badge'
import { formatQuoteNumber, type QuoteStatus } from '@/lib/quotes'
import { formatCurrency, formatDate } from '@/lib/utils'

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
          <p className="page-subtitle">Envía precios a tus clientes y conviértelos en venta cuando acepten</p>
        </div>
        {!failed && (
          <div className="header-quick-links">
            <Link href="/dashboard/quotes/new" className="quick-link" id="new-quote-button">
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
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <FilterPills
              options={FILTERS.map((f) => ({
                ...f,
                count: quotes.filter((q) => matches(q, f.key)).length,
              }))}
              active={status}
              onChange={(key) => { setStatus(key); setPage(1) }}
            />
            <div className="relative w-full sm:w-72">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1) }}
                placeholder="Buscar por cliente o número…"
                aria-label="Buscar cotización"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white !pl-9 pr-4 text-sm text-[var(--text-primary)] shadow-sm outline-none transition-colors placeholder:text-[var(--text-subtle)] focus:border-[var(--brand-500)]"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-1)] shadow-surface">
            {rows.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-[var(--text-secondary)]">
                No hay cotizaciones que coincidan con tu búsqueda.
              </p>
            ) : (
              <>
                <ul className="divide-y divide-slate-100">
                  {rows.map((quote) => (
                    <li key={quote.id}>
                      <Link
                        href={`/dashboard/quotes/${quote.id}`}
                        className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 text-sm transition-colors hover:bg-slate-50/60"
                      >
                        <span className="min-w-0 flex-1 basis-40">
                          <span className="block truncate font-semibold text-[var(--text-primary)]">{quote.clientName}</span>
                          <span className="text-[var(--text-secondary)]">
                            {formatQuoteNumber(quote.number)}
                            {(quote.status === 'draft' || quote.status === 'sent') && ` · Vence el ${formatDate(quote.validUntil)}`}
                            {quote.status === 'expired' && ` · Venció el ${formatDate(quote.validUntil)}`}
                            {quote.isRequest && ' · Llegó de tu catálogo'}
                          </span>
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                          {formatCurrency(quote.total, currency)}
                        </span>
                        <span className="sm:w-28 sm:text-right">
                          <QuoteStatusBadge status={quote.status} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-slate-100 bg-slate-50/50">
                  <Pagination current={currentPage} total={filtered.length} pageSize={PAGE_SIZE} onChange={setPage} />
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
