import { cn } from '@/lib/utils'

const VARIANT_CLASS: Record<string, string> = {
  critical: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  warning: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  ok: 'bg-[var(--success-soft)] text-[var(--success)]',
  out: 'bg-slate-200 text-slate-700',
}

export function StockBadge({
  stock,
  minimum,
  trackStock,
  className,
}: {
  stock: number
  minimum: number
  trackStock: boolean
  className?: string
}) {
  if (!trackStock) return null

  let variant: string
  let label: string

  if (stock <= 0) {
    variant = 'out'
    label = 'Agotado'
  } else if (stock <= minimum) {
    variant = 'critical'
    label = `Quedan ${stock}`
  } else if (stock <= minimum * 2) {
    variant = 'warning'
    label = `Quedan ${stock}`
  } else {
    variant = 'ok'
    label = `Tienes ${stock}`
  }

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-semibold',
        VARIANT_CLASS[variant],
        className,
      )}
    >
      {label}
    </span>
  )
}
