'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { FileUp, Package, ScanBarcode, Share2 } from 'lucide-react'
import { SearchField } from '@/components/ui/kit'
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
          <p className="page-subtitle">Toca lo que quieras pedir, vender o cotizar</p>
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
          <SearchField
            id="catalog-search"
            label="Buscar en el catálogo"
            placeholder="Busca un producto o tono"
            value={filters.query}
            onChange={(query) => setFilters({ query })}
          />
          <button
            type="button"
            onClick={() => setScanning(true)}
            id="scan-button"
            aria-label="Escanear código de barras"
            className="quick-link shrink-0 cursor-pointer"
          >
            <ScanBarcode size={20} />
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

      <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 xl:grid-cols-5">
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
            Ver más ({lines.length - visible})
          </button>
        </div>
      )}
    </div>
  )
}
