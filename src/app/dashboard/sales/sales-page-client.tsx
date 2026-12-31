'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { BarChart3, CircleAlert, Clock, CreditCard, Download, Plus, Search, ShoppingCart } from 'lucide-react'
import { KpiCard } from '@/components/dashboard/kpi-card'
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
  overdueCount: string
  overdueAmount: string
  monthTotalDelta: { text: string; positive: boolean } | null
  monthCollectedDelta: { text: string; positive: boolean } | null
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
  { key: 'partial', label: 'Parciales' },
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
    countClass: 'bg-slate-200 text-[var(--text-primary)]',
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
            <p className="page-subtitle">Gestiona y consulta el historial de ventas de tu negocio</p>
          </div>
          <div className="header-quick-links">
            <Link href="/dashboard/sales/new" className="quick-link">
              <Plus size={16} />
              Nueva venta
            </Link>
          </div>
        </div>

        <div className="empty-placeholder">
          <ShoppingCart size={32} color="var(--text-subtle)" />
          <p>Aún no has registrado ventas.</p>
          <Link href="/dashboard/sales/new" className="quick-link mt-4">
            <Plus size={16} />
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
          <p className="page-subtitle">Gestiona y consulta el historial de ventas de tu negocio</p>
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
          <Link href="/dashboard/sales/new" className="quick-link">
            <Plus size={16} />
            Nueva venta
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="sp-kpi-grid">
        <KpiCard
          label="Vendido este mes"
          value={kpis.monthTotal}
          deltaText={kpis.monthTotalDelta?.text}
          deltaClassName={kpis.monthTotalDelta && !kpis.monthTotalDelta.positive ? 'text-[var(--danger-500)]' : undefined}
          icon={<BarChart3 size={22} className="text-white" />}
          iconBg="bg-[var(--brand-500)]"
          sparklineColor="#BE3171"
        />
        <KpiCard
          label="Cobrado este mes"
          value={kpis.monthCollected}
          deltaText={kpis.monthCollectedDelta?.text}
          deltaClassName={kpis.monthCollectedDelta && !kpis.monthCollectedDelta.positive ? 'text-[var(--danger-500)]' : undefined}
          icon={<CreditCard size={22} className="text-white" />}
          iconBg="bg-[var(--info-500)]"
          sparklineColor="#26C6FF"
        />
        <KpiCard
          label="Saldo por cobrar"
          value={kpis.pendingBalance}
          icon={<Clock size={22} className="text-white" />}
          iconBg="bg-[var(--warning-tile)]"
          sparklineColor="#F4B24D"
        />
        <KpiCard
          label="Ventas vencidas"
          value={kpis.overdueCount}
          subtitle={kpis.overdueAmount}
          subtitleClassName="text-[var(--danger-500)]"
          icon={<CircleAlert size={22} className="text-white" />}
          iconBg="bg-[var(--danger-500)]"
          sparklineColor="#F05D6C"
        />
      </div>

      {/* Filters + search */}
      <div className="mb-4 mt-6 flex flex-wrap items-center justify-between gap-4">
        <FilterPills options={filterOptions} active={status} onChange={(key) => { setStatus(key); setPage(1) }} />
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1) }}
            placeholder={showDrafts ? 'Buscar por cliente o producto…' : 'Buscar por cliente o #venta…'}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white !pl-9 pr-4 text-sm text-[var(--text-primary)] shadow-sm outline-none transition-colors placeholder:text-[var(--text-subtle)] focus:border-[var(--brand-500)] sm:w-72"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-1)] shadow-surface">
        {showDrafts ? (
          <DraftsList
            drafts={visibleDrafts}
            businessId={businessId}
            currency={currency}
            searching={draftQuery !== ''}
          />
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-50">
                  {['Venta', 'Cliente', 'Fecha', 'Total', 'Pagado', 'Saldo', 'Estado', 'Acciones'].map((h) => {
                    const isRight = ['Total', 'Pagado', 'Saldo'].includes(h)
                    return (
                      <th
                        key={h}
                        className={`px-5 py-4 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--brand-500)] ${isRight ? 'text-right' : 'text-left'}`}
                      >
                        {h}
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((sale) => (
                  <SalesTableRow key={sale.id} sale={sale} currency={currency} />
                ))}
              </tbody>
            </table>
          </div>

          {filtered.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-[var(--text-secondary)]">
              No hay ventas que coincidan con tu búsqueda.
            </p>
          ) : (
            <div className="border-t border-slate-100 bg-slate-50/50">
              <Pagination
                current={currentPage}
                total={filtered.length}
                pageSize={PAGE_SIZE}
                onChange={setPage}
              />
            </div>
          )}
          </>
        )}
      </div>
    </div>
  )
}
