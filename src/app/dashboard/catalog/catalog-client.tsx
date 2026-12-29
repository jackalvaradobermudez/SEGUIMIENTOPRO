'use client'

import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Check, Package, Plus, Search } from 'lucide-react'
import { addCatalogProductToMyProducts } from './actions'
import { formatCurrency } from '@/lib/utils'
import type { CatalogProductRow } from './page'

const CATEGORY_COLORS: Record<string, string> = {
  Maquillaje: 'bg-pink-100 text-pink-600',
  'Cuidado de la Piel': 'bg-emerald-100 text-emerald-600',
  Fragancias: 'bg-violet-100 text-violet-600',
  'Cuidado del Cuerpo': 'bg-sky-100 text-sky-600',
}

export default function CatalogClient({
  catalog,
  currency,
}: {
  catalog: CatalogProductRow[]
  currency: string
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [visible, setVisible] = useState(60)
  const [added, setAdded] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<string | null>(null)

  const categories = useMemo(() => {
    const s = new Set(catalog.map((p) => p.category).filter((c): c is string => !!c))
    return Array.from(s).sort()
  }, [catalog])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return catalog.filter((p) => {
      if (category && p.category !== category) return false
      if (q && !`${p.name} ${p.sku ?? ''}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [catalog, query, category])

  async function handleAdd(p: CatalogProductRow) {
    setBusy(p.id)
    const result = await addCatalogProductToMyProducts(p.id)
    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Agregado a tus productos')
      setAdded((prev) => new Set(prev).add(p.id))
    }
    setBusy(null)
  }

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Catálogo</h1>
          <p className="page-subtitle">Explora el catálogo y agrega productos a tu listado</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar producto o SKU…"
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-4 text-sm outline-none transition-colors focus:border-[var(--brand-500)] sm:w-80"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
              category === '' ? 'bg-[var(--brand-500)] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Todas
          </button>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                category === c ? 'bg-[var(--brand-500)] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Grid de productos */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {filtered.slice(0, visible).map((p) => {
          const isAdded = added.has(p.id)
          const color = CATEGORY_COLORS[p.category ?? ''] ?? 'bg-slate-100 text-slate-500'
          return (
            <div
              key={p.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition-all hover:shadow-md"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-slate-50">
                {p.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Package size={40} className="text-slate-300" />
                  </div>
                )}
                {p.category && (
                  <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${color}`}>
                    {p.category}
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <p className="line-clamp-2 text-sm font-semibold leading-tight text-[var(--text-primary)]" title={p.name}>
                  {p.name}
                </p>
                {p.sku && <p className="text-xs text-[var(--text-secondary)]">SKU {p.sku}</p>}
                <div className="mt-auto flex items-center justify-between pt-2">
                  <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                    {formatCurrency(p.default_price, currency)}
                  </span>
                  <button
                    type="button"
                    disabled={isAdded || busy === p.id}
                    onClick={() => handleAdd(p)}
                    className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                      isAdded
                        ? 'bg-emerald-100 text-emerald-600'
                        : 'bg-[var(--brand-500)] text-white hover:bg-[var(--brand-600)] disabled:opacity-60'
                    }`}
                  >
                    {isAdded ? <Check size={14} /> : <Plus size={14} />}
                    {isAdded ? 'Agregado' : 'Agregar'}
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {filtered.length === 0 && (
        <div className="empty-placeholder mt-10">
          <Package size={32} color="var(--text-subtle)" />
          <p>No se encontraron productos en el catálogo.</p>
        </div>
      )}

      {filtered.length > visible && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setVisible((v) => v + 60)}
            className="quick-link cursor-pointer"
          >
            Cargar más ({filtered.length - visible} restantes)
          </button>
        </div>
      )}
    </div>
  )
}
