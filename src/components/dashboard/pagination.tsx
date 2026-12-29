'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PaginationProps {
  current: number
  total: number
  pageSize: number
  onChange: (page: number) => void
}

export function Pagination({ current, total, pageSize, onChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null

  const start = (current - 1) * pageSize + 1
  const end = Math.min(current * pageSize, total)

  // Construir la secuencia de páginas con elipsis.
  const candidates = new Set<number>([1, pages, current, current - 1, current + 1])
  for (const n of candidates) {
    if (n >= 1 && n <= pages) candidates.add(n)
  }
  const sorted = Array.from(candidates).filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)

  const items: Array<number | 'ellipsis'> = []
  for (let i = 0; i < sorted.length; i++) {
    const page = sorted[i]
    const prev = items[items.length - 1]
    if (prev !== undefined && prev !== 'ellipsis' && page - (prev as number) > 1) {
      items.push('ellipsis')
    }
    items.push(page)
  }

  const btnClass =
    'flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm font-semibold transition-all'

  return (
    <div className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[13px] text-[var(--text-primary)]">
        Mostrando {start} a {end} de {total} ventas
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(current - 1)}
          disabled={current === 1}
          className={cn(btnClass, 'border border-transparent bg-transparent text-[var(--text-secondary)] hover:border-slate-200 hover:bg-slate-50 disabled:opacity-30')}
          aria-label="Página anterior"
        >
          <ChevronLeft size={14} />
        </button>

        {items.map((item, i) =>
          item === 'ellipsis' ? (
            <span key={`ellipsis-${i}`} className="px-1 text-[var(--text-secondary)]">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onChange(item)}
              className={cn(
                btnClass,
                item === current
                  ? 'bg-[var(--brand-500)] text-white shadow-sm'
                  : 'border border-transparent bg-transparent text-[var(--text-primary)] hover:border-slate-200 hover:bg-slate-50',
              )}
            >
              {item}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => onChange(current + 1)}
          disabled={current >= pages}
          className={cn(btnClass, 'border border-slate-200 bg-slate-50 text-[var(--text-secondary)] hover:bg-slate-100 disabled:opacity-30')}
          aria-label="Página siguiente"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  )
}
