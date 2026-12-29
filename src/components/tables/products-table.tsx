'use client'

import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import Link from 'next/link'
import { Package, Pencil, Trash2 } from 'lucide-react'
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
import { formatCurrency, formatDate } from '@/lib/utils'
import { formatPoints } from '@/lib/points'
import { marginPercent } from '@/lib/profit'

export type ProductRow = {
  id: string
  name: string
  category: string | null
  default_price: number
  cost_price: number | null
  points: number | null
  stock: number
  stock_minimum: number
  track_stock: boolean
  is_active: boolean
  lot: string | null
  expiry_date: string | null
  image_url: string | null
}

export function ProductsTable({ products, currency }: { products: ProductRow[]; currency: string }) {
  const [categoryFilter, setCategoryFilter] = useState('')
  const [rows, setRows] = useState(products)

  const categories = useMemo(() => {
    const set = new Set(rows.map((p) => p.category).filter((c): c is string => !!c))
    return Array.from(set)
  }, [rows])

  const filtered = useMemo(() => {
    if (categoryFilter === '') return rows
    return rows.filter((p) => p.category === categoryFilter)
  }, [rows, categoryFilter])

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
      <Select value={categoryFilter} onValueChange={(value) => setCategoryFilter(value ?? '')}>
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
              {filtered.map((product) => {
                const margin = marginPercent(product.default_price, product.cost_price)
                const today = new Date().toISOString().split('T')[0]
                const expired = product.expiry_date != null && product.expiry_date < today

                return (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {product.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="h-9 w-9 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-300">
                            <Package size={16} />
                          </div>
                        )}
                        <span>
                          <span className="block font-semibold text-[var(--text-primary)]">{product.name}</span>
                          {product.points != null && (
                            <span className="text-xs text-[var(--text-secondary)]">{formatPoints(product.points)} puntos</span>
                          )}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-[var(--text-secondary)]">{product.category ?? '—'}</TableCell>
                    <TableCell className="text-right font-medium text-[var(--text-primary)] tabular-nums">{formatCurrency(product.default_price, currency)}</TableCell>
                    <TableCell className="text-right text-[var(--text-secondary)] tabular-nums">
                      {product.cost_price ? formatCurrency(product.cost_price, currency) : 'Sin costo'}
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
        </div>
      </div>
    </div>
  )
}
