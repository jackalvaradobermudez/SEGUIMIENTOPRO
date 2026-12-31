'use client'

import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import Link from 'next/link'
import { Package, Trash2 } from 'lucide-react'
import { StockBadge } from '@/components/inventory/StockBadge'
import { Button } from '@/components/ui/button'
import { RowList, SearchField } from '@/components/ui/kit'
import { Switch } from '@/components/ui/switch'
import { FilterChips } from '@/components/products/filter-chips'
import { deleteProductAction, toggleProductActiveAction } from '@/app/dashboard/products/actions'
import { ProductPhoto } from '@/components/products/product-photo'
import { QuickPhotoButton } from '@/components/products/quick-photo-button'
import { searchProducts } from '@/lib/product-search'
import { formatCurrency, formatDate } from '@/lib/utils'
import { formatPoints } from '@/lib/points'
import { marginPercent } from '@/lib/profit'

export type ProductRow = {
  id: string
  name: string
  sku: string | null
  category: string | null
  default_price: number
  cost_price: number | null
  cost_is_estimated: boolean
  points: number | null
  stock: number
  stock_minimum: number
  track_stock: boolean
  is_active: boolean
  lot: string | null
  expiry_date: string | null
  image_url: string | null
  /** Salió de la lista de la compañía. */
  is_discontinued: boolean
}

const PAGE_SIZE = 50

const STATUS_FILTERS: { value: string; label: string; matches: (product: ProductRow) => boolean }[] = [
  { value: '', label: 'Todos', matches: () => true },
  { value: 'disponibles', label: 'Con existencias', matches: (p) => p.track_stock && p.stock > 0 },
  { value: 'agotados', label: 'Agotados', matches: (p) => p.track_stock && p.stock <= 0 },
  { value: 'sin-foto', label: 'Sin foto', matches: (p) => !p.image_url },
  { value: 'fuera-de-lista', label: 'Fuera de la lista actual', matches: (p) => p.is_discontinued },
]

export function ProductsTable({
  products,
  businessId,
  currency,
}: {
  products: ProductRow[]
  businessId: string
  currency: string
}) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [categoryFilter, setCategoryFilter] = useState('')
  const [rows, setRows] = useState(products)

  const categories = useMemo(() => {
    const set = new Set(rows.map((p) => p.category).filter((c): c is string => !!c))
    return Array.from(set)
  }, [rows])

  // Los contadores de cada filtro respetan la búsqueda y la categoría elegidas.
  const matching = useMemo(
    () => searchProducts(categoryFilter ? rows.filter((p) => p.category === categoryFilter) : rows, query),
    [rows, categoryFilter, query],
  )
  const filtered = matching.filter(STATUS_FILTERS.find((f) => f.value === status)!.matches)

  async function handleToggle(productId: string, next: boolean) {
    setRows((prev) => prev.map((p) => (p.id === productId ? { ...p, is_active: next } : p)))
    const result = await toggleProductActiveAction(productId, next)
    if (result?.error) {
      toast.error(result.error)
      setRows((prev) => prev.map((p) => (p.id === productId ? { ...p, is_active: !next } : p)))
      return
    }
    toast.success(next ? 'Producto activado' : 'Producto desactivado')
  }

  async function handleDelete(product: ProductRow) {
    if (!window.confirm(`¿Eliminar "${product.name}"? Esta acción no se puede deshacer.`)) return
    setRows((prev) => prev.filter((p) => p.id !== product.id))
    const result = await deleteProductAction(product.id)
    if (result?.error) {
      toast.error(result.error)
      setRows((prev) => [...prev, product].sort((a, b) => a.name.localeCompare(b.name)))
      return
    }
    toast.success('Producto eliminado')
  }

  if (products.length === 0) {
    return (
      <div className="empty-placeholder">
        <Package size={32} color="var(--text-subtle)" />
        <p>Aún no tienes productos registrados.</p>
        <Link href="/dashboard/products/new" id="products-empty-cta" className="placeholder-cta">
          Agrega tu primer producto
        </Link>
      </div>
    )
  }

  const today = new Date().toISOString().split('T')[0]

  return (
    <div className="flex flex-col gap-4">
      <SearchField
        id="products-search"
        label="Buscar en tus productos"
        placeholder="Busca un producto o tono"
        value={query}
        onChange={(value) => {
          setQuery(value)
          setVisible(PAGE_SIZE)
        }}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterChips
          label="Filtrar productos"
          options={STATUS_FILTERS.filter((f) => f.value !== 'fuera-de-lista' || rows.some(f.matches)).map((f) => ({
            value: f.value,
            label: f.label,
            count: matching.filter(f.matches).length,
          }))}
          value={status}
          onChange={(value) => {
            setStatus(value)
            setVisible(PAGE_SIZE)
          }}
        />
        {categories.length > 1 && (
          <select
            id="products-category-filter"
            aria-label="Categoría"
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value)
              setVisible(PAGE_SIZE)
            }}
            className="h-11 bg-white! py-0!"
          >
            <option value="">Todas las categorías</option>
            {categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-[var(--text-secondary)]">
          Ningún producto coincide. Prueba con otra palabra o quita los filtros.
        </p>
      ) : (
        <RowList id="products-list">
          {filtered.slice(0, visible).map((product) => {
            const margin = marginPercent(product.default_price, product.cost_price)
            const expired = product.expiry_date != null && product.expiry_date < today
            const facts = [
              product.cost_price
                ? `Te cuesta ${formatCurrency(product.cost_price, currency)}${product.cost_is_estimated ? ' (estimado)' : ''}`
                : 'Sin costo',
              margin != null && `ganas ${margin} %`,
              product.points != null && `${formatPoints(product.points)} puntos`,
            ].filter(Boolean)
            return (
              <li key={product.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                {product.image_url ? (
                  <ProductPhoto src={product.image_url} className="h-16 w-14 rounded-[14px] bg-[var(--surface-3)] object-cover" />
                ) : (
                  <QuickPhotoButton
                    productId={product.id}
                    productName={product.name}
                    businessId={businessId}
                    onSaved={(url) => setRows((prev) => prev.map((p) => (p.id === product.id ? { ...p, image_url: url } : p)))}
                  />
                )}
                <Link
                  href={`/dashboard/products/${product.id}/edit`}
                  prefetch={false}
                  className="min-w-0 flex-1 text-[var(--text)] hover:text-[var(--text)]"
                >
                  <span className="line-clamp-2 text-base leading-snug font-semibold">{product.name}</span>
                  <span className="mt-0.5 block text-sm text-[var(--text-secondary)]">{facts.join(' · ')}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--text-secondary)]">
                    <span className="text-base font-bold tabular-nums text-[var(--text)]">
                      {formatCurrency(product.default_price, currency)}
                    </span>
                    {product.track_stock && <StockBadge stock={product.stock} minimum={product.stock_minimum} trackStock />}
                    {product.is_discontinued && <span>Fuera de la lista actual</span>}
                    {product.lot && <span>Lote {product.lot}</span>}
                    {product.expiry_date && (
                      <span className={expired ? 'font-semibold text-[var(--danger)]' : undefined}>
                        {expired ? 'Venció el' : 'Vence el'} {formatDate(product.expiry_date)}
                      </span>
                    )}
                    {!product.is_active && <span className="font-semibold">Oculto en ventas</span>}
                  </span>
                </Link>
                <span className="flex shrink-0 flex-col items-center gap-1 sm:flex-row sm:gap-3">
                  <Switch
                    checked={product.is_active}
                    onCheckedChange={(checked) => handleToggle(product.id, checked)}
                    aria-label={product.is_active ? `Ocultar ${product.name}` : `Mostrar ${product.name}`}
                  />
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(product)} aria-label={`Eliminar ${product.name}`}>
                    <Trash2 />
                  </Button>
                </span>
              </li>
            )
          })}
        </RowList>
      )}

      {filtered.length > visible && (
        <button type="button" onClick={() => setVisible((v) => v + PAGE_SIZE)} className="quick-link cursor-pointer self-center">
          Ver más ({filtered.length - visible})
        </button>
      )}
    </div>
  )
}
