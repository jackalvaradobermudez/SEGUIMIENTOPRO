'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { FileUp, Package, ScanBarcode, Search, Share2 } from 'lucide-react'
import { useCatalog } from '@/components/catalog/catalog-provider'
import { FiltersPanel } from '@/components/catalog/filters-panel'
import { LineCard } from '@/components/catalog/line-card'
import { ScanDialog } from '@/components/catalog/scan-dialog'
import { FilterChips } from '@/components/products/filter-chips'
import { NO_FILTERS, filterCatalog, type CatalogFilters } from '@/lib/catalog'
import { groupLines } from '@/lib/product-lines'

const STOCK_FILTERS: { value: CatalogFilters['stock']; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'con', label: 'Con existencias' },
  { value: 'sin', label: 'Agotados' },
]

export default function CatalogClient({ canUpdateList }: { canUpdateList: boolean }) {
  const { items, filters, setFilters, visible, showMore } = useCatalog()
  const [scanning, setScanning] = useState(false)

  const categories = useMemo(
    () => [...new Set(items.map((i) => i.category).filter((c): c is string => !!c))].sort(),
    [items],
  )
  const found = useMemo(() => filterCatalog(items, filters), [items, filters])
  const lines = useMemo(() => groupLines(found), [found])
  const hasFilters = Object.values(filters).some(Boolean)

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Catálogo</h1>
          <p className="page-subtitle">Elige productos y cantidades para pedir, vender o cotizar</p>
        </div>
        <div className="header-quick-links">
          <Link href="/dashboard/settings/catalog-link" id="share-catalog" className="quick-link">
            <Share2 size={16} />
            Compartir
          </Link>
          {canUpdateList && (
            <Link href="/dashboard/settings/catalog" id="update-price-list" className="quick-link">
              <FileUp size={16} />
              Actualizar lista
            </Link>
          )}
        </div>
      </div>

      <div className="mb-6 flex flex-col gap-3">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
            <input
              type="text"
              value={filters.query}
              onChange={(e) => setFilters({ query: e.target.value })}
              placeholder="Buscar producto, tono o SKU…"
              aria-label="Buscar en el catálogo"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white !pl-9 pr-4 text-sm outline-none transition-colors focus:border-[var(--brand-500)]"
            />
          </div>
          <button
            type="button"
            onClick={() => setScanning(true)}
            id="scan-button"
            aria-label="Escanear código de barras"
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium hover:bg-slate-50"
          >
            <ScanBarcode size={16} />
            <span className="hidden sm:inline">Escanear</span>
          </button>
          <FiltersPanel />
        </div>
        <FilterChips label="Existencias" options={STOCK_FILTERS} value={filters.stock} onChange={(stock) => setFilters({ stock })} />
        <FilterChips
          label="Categoría"
          options={['', ...categories].map((c) => ({ value: c, label: c || 'Todas las categorías' }))}
          value={filters.category}
          onChange={(category) => setFilters({ category })}
        />
        <p className="text-sm text-[var(--text-secondary)]" aria-live="polite">
          {found.length === 1 ? '1 producto' : `${found.length} productos`}
          {lines.length < found.length && ` en ${lines.length} ${lines.length === 1 ? 'ficha' : 'fichas'}`}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
        {lines.slice(0, visible).map((line) => (
          <LineCard key={line.key} line={line} />
        ))}
      </div>

      {lines.length === 0 && (
        <div className="empty-placeholder mt-10">
          <Package size={32} color="var(--text-subtle)" />
          <p>No se encontraron productos en el catálogo.</p>
          {hasFilters && (
            <button type="button" className="placeholder-cta cursor-pointer" onClick={() => setFilters(NO_FILTERS)}>
              Quitar la búsqueda y los filtros
            </button>
          )}
        </div>
      )}

      {scanning && <ScanDialog onClose={() => setScanning(false)} />}

      {lines.length > visible && (
        <div className="mt-6 text-center">
          <button type="button" onClick={showMore} className="quick-link cursor-pointer">
            Cargar más ({lines.length - visible} restantes)
          </button>
        </div>
      )}
    </div>
  )
}
