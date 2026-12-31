'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ClipboardCheck, FileUp, Package, ScanBarcode } from 'lucide-react'
import { FindByCodeDialog } from '@/components/inventory/find-by-code-dialog'
import { InventoryRow } from '@/components/inventory/inventory-row'
import { StockHistory } from '@/components/inventory/stock-history'
import { RowList, SearchField, Stat, Stats } from '@/components/ui/kit'
import { FilterChips } from '@/components/products/filter-chips'
import type { BarcodeLink } from '@/lib/barcodes'
import {
  NO_INVENTORY_FILTERS,
  SORT_LABELS,
  STATE_LABELS,
  expiresSoon,
  filterInventory,
  formatUnits,
  summarize,
  type InventoryFilters,
  type InventoryItem,
  type InventorySort,
  type InventoryState,
} from '@/lib/inventory'
import type { StockEvent } from '@/lib/supabase/get-inventory'
import { formatCurrency } from '@/lib/utils'

const PAGE = 30
const SELECT = 'h-11 min-w-0 flex-1 bg-white! py-0!'
/** Los filtros van en la dirección: al volver de un producto la lista sigue igual. */
const PARAMS = { query: 'buscar', state: 'estado', category: 'categoria', sort: 'orden' } as const

function readFilters(params: { get: (name: string) => string | null }): InventoryFilters {
  const state = params.get(PARAMS.state) ?? ''
  const sort = params.get(PARAMS.sort) ?? ''
  return {
    query: params.get(PARAMS.query) ?? '',
    category: params.get(PARAMS.category) ?? '',
    state: state in STATE_LABELS ? (state as InventoryState) : '',
    sort: sort in SORT_LABELS ? (sort as InventorySort) : '',
  }
}

export default function InventoryClient({
  items,
  history,
  barcodes,
  currency,
  today,
}: {
  items: (InventoryItem & { catalogId: string | null })[]
  history: StockEvent[]
  barcodes: BarcodeLink[]
  currency: string
  today: string
}) {
  const searchParams = useSearchParams()
  const [filters, setAllFilters] = useState(() => readFilters(searchParams))
  const [visible, setVisible] = useState(PAGE)
  const [scanning, setScanning] = useState(false)

  const summary = useMemo(() => summarize(items), [items])
  const found = useMemo(() => filterInventory(items, filters, today), [items, filters, today])
  const categories = useMemo(() => [...new Set(items.map((i) => i.category).filter((c): c is string => !!c))].sort(), [items])
  const names = useMemo(() => new Map(items.map((i) => [i.id, i.name])), [items])
  const states = (Object.keys(STATE_LABELS) as InventoryState[]).filter(
    (state) => state !== 'vence' || filters.state === 'vence' || items.some((i) => expiresSoon(i, today)),
  )

  function setFilters(change: Partial<InventoryFilters>) {
    const next = { ...filters, ...change }
    setAllFilters(next)
    setVisible(PAGE)
    const params = new URLSearchParams()
    for (const key of Object.keys(PARAMS) as (keyof typeof PARAMS)[]) if (next[key]) params.set(PARAMS[key], next[key])
    window.history.replaceState(null, '', params.size > 0 ? `?${params}` : window.location.pathname)
  }

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventario</h1>
          <p className="page-subtitle">Lo que tienes, lo que se está moviendo y lo que falta</p>
        </div>
        <div className="header-quick-links">
          <Link href="/dashboard/orders/import" className="quick-link" id="import-order-button">
            <FileUp size={16} />
            Subir pedido en PDF
          </Link>
          <Link href="/dashboard/inventory/count" className="quick-link" id="camera-count">
            <ClipboardCheck size={16} />
            Contar con la cámara
          </Link>
        </div>
      </div>

      <div className="mb-5 flex gap-2">
        <SearchField
          id="inventory-search"
          label="Buscar en el inventario"
          placeholder="Busca un producto o tono"
          value={filters.query}
          onChange={(query) => setFilters({ query })}
        />
        <button
          type="button"
          id="scan-inventory"
          onClick={() => setScanning(true)}
          aria-label="Buscar con el código de barras"
          className="quick-link shrink-0 cursor-pointer"
        >
          <ScanBarcode size={20} />
          <span className="hidden sm:inline">Escanear</span>
        </button>
      </div>

      {!filters.query.trim() && (
        <Stats id="inventory-summary">
          <Stat label="Unidades" value={formatUnits(summary.units)} detail={`De ${summary.stocked} ${summary.stocked === 1 ? 'producto' : 'productos'}`} />
          <Stat
            label="Si lo vendes todo"
            value={formatCurrency(summary.saleValue, currency)}
            detail={
              summary.withoutCost === 0
                ? `Te costó ${formatCurrency(summary.costValue, currency)}`
                : `Falta el costo de ${summary.withoutCost} ${summary.withoutCost === 1 ? 'producto' : 'productos'}`
            }
          />
          <Stat label="Por reponer" value={String(summary.restock)} detail="Alcanzan para menos de 30 días" />
          <Stat label="Agotados" value={String(summary.empty)} detail={`De ${items.length} productos en total`} />
        </Stats>
      )}

      <div className="mb-4 flex flex-col gap-3">
        <FilterChips
          label="Estado"
          options={states.map((value) => ({ value, label: STATE_LABELS[value] }))}
          value={filters.state}
          onChange={(state) => setFilters({ state })}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[15px] text-[var(--text-secondary)]">
          <p aria-live="polite" id="inventory-found">
            {found.length === 1 ? '1 producto' : `${found.length} productos`}
          </p>
          <div className="flex w-full gap-2 sm:w-auto">
            {categories.length > 1 && (
              <select
                aria-label="Categoría"
                value={filters.category}
                onChange={(e) => setFilters({ category: e.target.value })}
                className={SELECT}
              >
                <option value="">Todas las categorías</option>
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            )}
            <select
              aria-label="Ordenar por"
              value={filters.sort}
              onChange={(e) => setFilters({ sort: e.target.value as InventorySort })}
              className={SELECT}
            >
              {Object.entries(SORT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {found.length === 0 ? (
        <div className="empty-placeholder">
          <Package size={32} color="var(--text-subtle)" />
          <p>{items.length === 0 ? 'Aún no tienes productos con control de existencias.' : 'Ningún producto coincide con la búsqueda y los filtros.'}</p>
          {items.length === 0 && (
            <Link href="/dashboard/catalog" className="placeholder-cta">
              Elegirlos del catálogo
            </Link>
          )}
          {items.length > 0 && (
            <button type="button" className="placeholder-cta cursor-pointer" onClick={() => setFilters(NO_INVENTORY_FILTERS)}>
              Quitar la búsqueda y los filtros
            </button>
          )}
        </div>
      ) : (
        <RowList id="inventory-list">
          {found.slice(0, visible).map((item) => (
            <InventoryRow key={item.id} item={item} currency={currency} today={today} />
          ))}
        </RowList>
      )}
      {found.length > visible && (
        <div className="mt-4 text-center">
          <button type="button" onClick={() => setVisible(visible + PAGE)} className="quick-link cursor-pointer">
            Ver más ({found.length - visible})
          </button>
        </div>
      )}

      <section className="mt-10" aria-labelledby="recent-title">
        <h2 id="recent-title" className="section-title mb-3">
          Movimientos recientes
        </h2>
        <StockHistory events={history} names={names} />
      </section>

      {scanning && <FindByCodeDialog items={items} barcodes={barcodes} onClose={() => setScanning(false)} />}
    </div>
  )
}
