import { AGING_BUCKETS } from '@/lib/constants'
import { formatCurrency } from '@/lib/utils'
import type { Database } from '@/types/database'

type AgingRow = Database['public']['Views']['v_aging_report']['Row']

const BAR: Record<keyof typeof AGING_BUCKETS, string> = {
  current: 'var(--success)',
  '1_30': 'var(--warning-tile)',
  '31_60': 'var(--warning)',
  '61_90': 'var(--danger)',
  '90_plus': 'var(--danger)',
}

/** Cuánto te deben según hace cuánto se venció. */
export function AgingSummary({ rows, currency }: { rows: Pick<AgingRow, 'aging_bucket' | 'balance' | 'sale_id'>[]; currency: string }) {
  const total = rows.reduce((sum, row) => sum + (row.balance ?? 0), 0)

  return (
    <ul className="flex flex-col gap-5 rounded-3xl border border-[var(--border)] bg-white p-5 sm:p-6" id="aging-summary">
      {(Object.keys(AGING_BUCKETS) as (keyof typeof AGING_BUCKETS)[]).map((key) => {
        const inBucket = rows.filter((row) => (row.aging_bucket ?? 'current') === key)
        const amount = inBucket.reduce((sum, row) => sum + (row.balance ?? 0), 0)
        const sales = new Set(inBucket.map((row) => row.sale_id)).size
        const percent = total > 0 ? Math.round((amount / total) * 100) : 0
        return (
          <li key={key}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-base font-semibold">{key === 'current' ? 'Al día' : `Venció hace ${AGING_BUCKETS[key].label.toLowerCase()}`}</span>
              <span className="text-base font-bold tabular-nums">{formatCurrency(amount, currency)}</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
              <div className="h-full rounded-full" style={{ width: `${percent}%`, background: BAR[key] }} />
            </div>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              {sales === 0 ? 'Ninguna venta' : `${sales === 1 ? '1 venta' : `${sales} ventas`} · ${percent} % del total`}
            </p>
          </li>
        )
      })}
    </ul>
  )
}
