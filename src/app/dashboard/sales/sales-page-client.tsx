'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Download, Plus, ShoppingCart } from 'lucide-react'
import { RowList, SearchField, Stat, Stats } from '@/components/ui/kit'
import { FilterPills } from '@/components/dashboard/filter-pills'
import { SalesTableRow, type SaleRow } from '@/components/dashboard/sales-table-row'
import { Pagination } from '@/components/dashboard/pagination'
import { DRAFTS_KEY, type DraftRow } from './drafts'
import { DraftsList } from './drafts-list'
import { exportToExcel } from '@/lib/utils/export-excel'
import { SALE_STATUS_LABEL } from '@/lib/constants'
import type { SaleStatus } from '@/types/database'

const PAGE_SIZE = 10

interface KpiSet {
  monthTotal: string
  monthCollected: string
  pendingBalance: string
  overdueCount: number
  overdueAmount: string
  monthTotalDelta: string | null
  monthCollectedDelta: string | null
}

interface SalesPageClientProps {
  sales: SaleRow[]
  drafts: DraftRow[]
  businessId: string
  initialStatus?: string
  currency: string
  kpis: KpiSet
}

const STATUS_KEYS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'Todas' },
  { key: 'paid', label: 'Pagadas' },
  { key: 'partial', label: 'Con abonos' },
  { key: 'pending', label: 'Pendientes' },
  { key: 'overdue', label: 'Vencidas' },
  { key: 'cancelled', label: 'Canceladas' },
  { key: DRAFTS_KEY, label: 'Borradores' },
]

export default function SalesPageClient({ sales, drafts, businessId, initialStatus = 'all', currency, kpis }: SalesPageClientProps) {
  const [status, setStatus] = useState(initialStatus)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: sales.length }
    for (const s of sales) c[s.status] = (c[s.status] ?? 0) + 1
    return c
  }, [sales])

  const filterOptions = STATUS_KEYS.map((opt) => ({
    key: opt.key,
    label: opt.label,
    count: opt.key === DRAFTS_KEY ? drafts.length : (counts[opt.key] ?? 0),
  }))

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sales.filter((s) => {
      if (status !== 'all' && s.status !== status) return false
      if (q && !`${s.clientName} ${s.clientEmail ?? ''} #${s.sale_number}`.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [sales, status, query])

  const showDrafts = status === DRAFTS_KEY
  const draftQuery = query.trim().toLowerCase()
  const visibleDrafts = drafts.filter((d) => `${d.clientName ?? ''} ${d.products.join(' ')}`.toLowerCase().includes(draftQuery))

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function handleExport() {
    exportToExcel({
      data: filtered,
      filename: 'ventas',
      sheetName: 'Ventas',
      headers: ['Venta', 'Cliente', 'Fecha', 'Total', 'Pagado', 'Saldo', 'Estado'],
      mapping: (s) => [
        { type: 'String', value: `#${s.sale_number}` },
        { type: 'String', value: s.clientName },
        { type: 'String', value: s.saleDate },
        { type: 'Number', value: s.total, style: 'Currency' },
        { type: 'Number', value: s.paid, style: 'Currency' },
        { type: 'Number', value: s.balance, style: 'Currency' },
        { type: 'String', value: SALE_STATUS_LABEL[s.status as SaleStatus] ?? s.status },
      ],
    })
  }

  if (sales.length === 0 && drafts.length === 0) {
    return (
      <div className="dashboard-page animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Ventas</h1>
            <p className="page-subtitle">Lo que has vendido y lo que falta por pagarte</p>
          </div>
        </div>

        <div className="empty-placeholder">
          <ShoppingCart size={32} color="var(--text-subtle)" />
          <p>Aún no has registrado ventas.</p>
          <Link href="/dashboard/sales/new" className="placeholder-cta">
            Registrar mi primera venta
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard-page animate-fade-in">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Ventas</h1>
          <p className="page-subtitle">Lo que has vendido y lo que falta por pagarte</p>
        </div>
        <div className="header-quick-links">
          <button
            type="button"
            onClick={handleExport}
            disabled={showDrafts}
            className="quick-link cursor-pointer disabled:cursor-default disabled:opacity-50"
          >
            <Download size={16} />
            Exportar
          </button>
          <Link href="/dashboard/sales/new" className="quick-link is-primary" id="new-sale-button">
            <Plus size={16} />
            Nueva venta
          </Link>
        </div>
      </div>

      <Stats>
        <Stat label="Vendiste este mes" value={kpis.monthTotal} detail={kpis.monthTotalDelta} />
        <Stat label="Te pagaron este mes" value={kpis.monthCollected} detail={kpis.monthCollectedDelta} />
        <Stat label="Te deben" value={kpis.pendingBalance} href="/dashboard/collections" />
        <Stat
          label="Ya se venció"
          value={kpis.overdueAmount}
          tone={kpis.overdueCount > 0 ? 'danger' : 'default'}
          detail={kpis.overdueCount === 1 ? '1 venta' : `${kpis.overdueCount} ventas`}
          href="/dashboard/collections"
        />
      </Stats>

      <div className="mb-4 flex flex-col gap-3">
        <SearchField
          id="sales-search"
          label="Buscar ventas"
          placeholder={showDrafts ? 'Busca un cliente o producto' : 'Busca un cliente o número'}
          value={query}
          onChange={(value) => { setQuery(value); setPage(1) }}
        />
        <FilterPills options={filterOptions} active={status} onChange={(key) => { setStatus(key); setPage(1) }} label="Estado de la venta" />
      </div>

      {showDrafts ? (
        <DraftsList drafts={visibleDrafts} businessId={businessId} currency={currency} searching={draftQuery !== ''} />
      ) : filtered.length === 0 ? (
        <p className="py-6 text-center text-[var(--text-secondary)]">No hay ventas que coincidan con tu búsqueda.</p>
      ) : (
        <>
          <RowList id="sales-list">
            {pageRows.map((sale) => (
              <SalesTableRow key={sale.id} sale={sale} currency={currency} />
            ))}
          </RowList>
          <Pagination current={currentPage} total={filtered.length} pageSize={PAGE_SIZE} onChange={setPage} noun="ventas" />
        </>
      )}
    </div>
  )
}
