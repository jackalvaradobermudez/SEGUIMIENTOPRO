'use client'

import { SlidersHorizontal } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import type { CatalogFilters } from '@/lib/catalog'
import { useCatalog } from './catalog-provider'

const FIELD = 'h-11 w-full bg-white! py-0!'
const CLEARED = { current: '', minPrice: '', maxPrice: '', minPoints: '', sort: '' } as const

/** Vigencia, precio, puntos y orden. Las existencias y la categoría van aparte, a la vista. */
export function FiltersPanel() {
  const { filters, setFilters } = useCatalog()
  const active = Object.keys(CLEARED).filter((key) => filters[key as keyof typeof CLEARED]).length

  const number = (key: 'minPrice' | 'maxPrice' | 'minPoints', label: string) => (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-[var(--text-secondary)]">
      {label}
      <input
        type="text"
        inputMode="numeric"
        value={filters[key]}
        onChange={(e) => setFilters({ [key]: e.target.value.replace(/\D/g, '') })}
        className={FIELD}
      />
    </label>
  )

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" className="h-auto px-4" id="catalog-filters" aria-label="Más filtros" />}>
        <SlidersHorizontal size={20} />
        <span className="hidden sm:inline">Filtros</span>
        {active > 0 && ` (${active})`}
      </PopoverTrigger>
      <PopoverContent className="flex w-72 flex-col gap-4 p-4" align="start">
        <label className="flex flex-col gap-1 text-sm text-[var(--text-secondary)]">
          Vigencia
          <select
            value={filters.current}
            onChange={(e) => setFilters({ current: e.target.value as CatalogFilters['current'] })}
            className={FIELD}
          >
            <option value="">Todos</option>
            <option value="si">En la lista actual</option>
            <option value="no">Fuera de la lista actual</option>
          </select>
        </label>
        <div className="flex gap-2">
          {number('minPrice', 'Precio desde')}
          {number('maxPrice', 'Precio hasta')}
        </div>
        {number('minPoints', 'Puntos desde')}
        <label className="flex flex-col gap-1 text-sm text-[var(--text-secondary)]">
          Ordenar por
          <select
            value={filters.sort}
            onChange={(e) => setFilters({ sort: e.target.value as CatalogFilters['sort'] })}
            className={FIELD}
          >
            <option value="">Categoría y nombre</option>
            <option value="precio-menor">Menor precio</option>
            <option value="precio-mayor">Mayor precio</option>
            <option value="puntos">Más puntos</option>
          </select>
        </label>
        {active > 0 && (
          <Button type="button" variant="outline" onClick={() => setFilters(CLEARED)}>
            Quitar estos filtros
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
