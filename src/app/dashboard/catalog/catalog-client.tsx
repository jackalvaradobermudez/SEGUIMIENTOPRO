'use client'

import { useMemo, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Check, Package, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatPoints } from '@/lib/points'
import { addCatalogProductsAction } from './actions'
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
  owned,
  currency,
}: {
  catalog: CatalogProductRow[]
  /** Fichas que ya están entre los productos del negocio. */
  owned: string[]
  currency: string
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [visible, setVisible] = useState(60)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saving, startSaving] = useTransition()
  const ownedIds = useMemo(() => new Set(owned), [owned])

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

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  function handleAdd() {
    startSaving(async () => {
      const result = await addCatalogProductsAction([...selected])
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success(result.added === 1 ? '1 producto agregado' : `${result.added} productos agregados`)
      setSelected(new Set())
    })
  }

  return (
    <>
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Catálogo</h1>
          <p className="page-subtitle">Elige varios productos y agrégalos de una vez a tu listado</p>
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
            className="h-10 w-full rounded-xl border border-slate-200 bg-white !pl-9 pr-4 text-sm outline-none transition-colors focus:border-[var(--brand-500)] sm:w-80"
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
          const isOwned = ownedIds.has(p.id)
          const isSelected = selected.has(p.id)
          const color = CATEGORY_COLORS[p.category ?? ''] ?? 'bg-slate-100 text-slate-500'
          return (
            <div
              key={p.id}
              className={`group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-all hover:shadow-md ${
                isSelected ? 'border-[var(--brand-500)] ring-2 ring-[var(--brand-500)]' : 'border-slate-100'
              }`}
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
                {p.points != null && <p className="text-xs text-[var(--text-secondary)]">{formatPoints(p.points)} puntos</p>}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-x-1 gap-y-2 pt-2">
                  <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                    {formatCurrency(p.default_price, currency)}
                  </span>
                  <button
                    type="button"
                    disabled={isOwned || saving}
                    aria-pressed={isSelected}
                    aria-label={isOwned ? `${p.name}: ya lo tienes` : `Elegir ${p.name}`}
                    onClick={() => toggle(p.id)}
                    className={`inline-flex h-8 items-center gap-0.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                      isOwned
                        ? 'bg-emerald-100 text-emerald-700'
                        : isSelected
                          ? 'bg-[var(--brand-600)] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-60'
                    }`}
                  >
                    {isOwned || isSelected ? <Check size={12} /> : <Plus size={12} />}
                    {isOwned ? 'Ya lo tienes' : isSelected ? 'Elegido' : 'Elegir'}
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

      {selected.size > 0 && <div className="h-28" aria-hidden />}
    </div>

    {/* Fuera de la página: su animación y el recorte de .dashboard-main impiden fijar la barra desde dentro. */}
    {selected.size > 0 && (
      <div
        className="fixed bottom-4 left-4 right-4 z-30 md:left-[calc(var(--sidebar-width)+3rem)] md:right-12 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-white p-4 shadow-lg"
        id="catalog-selection"
      >
        <p className="text-sm font-medium" aria-live="polite">
          {selected.size === 1 ? '1 producto elegido' : `${selected.size} productos elegidos`}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={() => setSelected(new Set())}>
            Quitar selección
          </Button>
          <Button type="button" disabled={saving} onClick={handleAdd} id="add-selected">
            {saving ? 'Agregando...' : 'Agregar a mis productos'}
          </Button>
        </div>
      </div>
    )}
    </>
  )
}
