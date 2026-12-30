'use client'

import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import Link from 'next/link'
import { Package, Pencil, Search, Trash2 } from 'lucide-react'
import { StockBadge } from '@/components/inventory/StockBadge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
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

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
          <input
            type="search"
            id="products-search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setVisible(PAGE_SIZE)
            }}
            placeholder="Buscar por nombre o SKU…"
            aria-label="Buscar en tus productos"
            className="h-10 w-full rounded-xl border border-slate-200 bg-white !pl-9 pr-4 text-sm outline-none transition-colors focus:border-[var(--brand-500)]"
          />
        </div>
        <Select
          value={categoryFilter}
          onValueChange={(value) => {
            setCategoryFilter(value ?? '')
            setVisible(PAGE_SIZE)
          }}
        >
          <SelectTrigger className="w-56" id="products-category-filter" aria-label="Filtrar por categoría">
            <SelectValue placeholder="Todas las categorías" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todas las categorías</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category} value={category}>
                {category}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar productos">
        {STATUS_FILTERS.filter((f) => f.value !== 'fuera-de-lista' || rows.some(f.matches)).map((filter) => (
          <button
            key={filter.value}
            type="button"
            aria-pressed={status === filter.value}
            onClick={() => {
              setStatus(filter.value)
              setVisible(PAGE_SIZE)
            }}
            className={`cursor-pointer rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
              status === filter.value ? 'bg-[var(--brand-500)] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {filter.label} <span className="tabular-nums opacity-75">{matching.filter(filter.matches).length}</span>
          </button>
        ))}
      </div>

      <div className="sp-card">
        <div className="sp-card-content !p-0 overflow-x-auto">
          <Table className="data-table">
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Categoría</TableHead>
                <TableHead className="text-right">Precio</TableHead>
                <TableHead className="text-right">Costo</TableHead>
                <TableHead className="text-right">Margen</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead>Lote</TableHead>
                <TableHead>Vencimiento</TableHead>
                <TableHead className="text-center">Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.slice(0, visible).map((product) => {
                const margin = marginPercent(product.default_price, product.cost_price)
                const today = new Date().toISOString().split('T')[0]
                const expired = product.expiry_date != null && product.expiry_date < today

                return (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {product.image_url ? (
                          <ProductPhoto src={product.image_url} className="size-11 rounded-lg" />
                        ) : (
                          <QuickPhotoButton
                            productId={product.id}
                            productName={product.name}
                            businessId={businessId}
                            onSaved={(url) =>
                              setRows((prev) => prev.map((p) => (p.id === product.id ? { ...p, image_url: url } : p)))
                            }
                          />
                        )}
                        <span>
                          <span className="block font-semibold text-[var(--text-primary)]">{product.name}</span>
                          {product.points != null && (
                            <span className="block text-xs text-[var(--text-secondary)]">{formatPoints(product.points)} puntos</span>
                          )}
                          {product.is_discontinued && (
                            <span className="block text-xs text-[var(--text-secondary)]">Fuera de la lista actual</span>
                          )}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-[var(--text-secondary)]">{product.category ?? '—'}</TableCell>
                    <TableCell className="text-right font-medium text-[var(--text-primary)] tabular-nums">{formatCurrency(product.default_price, currency)}</TableCell>
                    <TableCell className="text-right text-[var(--text-secondary)] tabular-nums">
                      {product.cost_price ? formatCurrency(product.cost_price, currency) : 'Sin costo'}
                      {!!product.cost_price && product.cost_is_estimated && <span className="block text-xs">Estimado</span>}
                    </TableCell>
                    <TableCell className="text-right text-[var(--text-secondary)] tabular-nums">
                      {margin != null ? `${margin}%` : '—'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {product.track_stock ? (
                        <StockBadge stock={product.stock} minimum={product.stock_minimum} trackStock={true} />
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-[var(--text-secondary)]">{product.lot ?? '—'}</TableCell>
                    <TableCell>
                      {product.expiry_date ? (
                        <span className={expired ? 'font-medium text-[var(--danger-500)]' : 'text-[var(--text-secondary)]'}>
                          {formatDate(product.expiry_date)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="inline-flex items-center justify-center">
                        <Switch
                          checked={product.is_active}
                          onCheckedChange={(checked) => handleToggle(product.id, checked)}
                          aria-label={product.is_active ? 'Desactivar producto' : 'Activar producto'}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/dashboard/products/${product.id}/edit`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[var(--text-secondary)] transition-colors hover:bg-slate-100 hover:text-[var(--brand-700)]"
                          aria-label="Editar producto"
                          title="Editar"
                        >
                          <Pencil size={14} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[var(--text-secondary)] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-[var(--danger-500)]"
                          aria-label="Eliminar producto"
                          title="Eliminar"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          {filtered.length === 0 && (
            <p className="px-6 py-10 text-center text-sm text-[var(--text-secondary)]">
              Ningún producto coincide. Prueba con otra palabra o quita los filtros.
            </p>
          )}
        </div>
      </div>

      {filtered.length > visible && (
        <button type="button" onClick={() => setVisible((v) => v + PAGE_SIZE)} className="quick-link cursor-pointer self-center">
          Ver más ({filtered.length - visible} restantes)
        </button>
      )}
    </div>
  )
}
