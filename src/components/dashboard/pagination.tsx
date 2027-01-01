'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PaginationProps {
  current: number
  total: number
  pageSize: number
  onChange: (page: number) => void
  /** Qué se está listando: «ventas». */
  noun: string
}

export function Pagination({ current, total, pageSize, onChange, noun }: PaginationProps) {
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
    'flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-full px-2 text-[15px] font-semibold transition-colors disabled:cursor-default'

  return (
    <div className="flex flex-col items-center gap-2 pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[15px] text-[var(--text-secondary)]">
        {start} a {end} de {total} {noun}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(current - 1)}
          disabled={current === 1}
          className={cn(btnClass, 'text-[var(--text)] hover:bg-slate-100 disabled:opacity-30')}
          aria-label="Página anterior"
        >
          <ChevronLeft size={20} />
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
                  ? 'bg-plum text-white'
                  : 'text-[var(--text)] hover:bg-slate-100',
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
          className={cn(btnClass, 'text-[var(--text)] hover:bg-slate-100 disabled:opacity-30')}
          aria-label="Página siguiente"
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  )
}
