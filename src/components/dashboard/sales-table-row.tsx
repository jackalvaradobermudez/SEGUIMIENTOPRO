import Link from 'next/link'
import { Eye } from 'lucide-react'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { SALE_STATUS_BADGE_CLASS, SALE_STATUS_LABEL } from '@/lib/constants'
import type { SaleStatus } from '@/types/database'

export interface SaleRow {
  id: string
  sale_number: number
  clientName: string
  clientEmail: string | null
  clientInitials: string
  clientAvatarColor: string
  saleDate: string
  total: number
  paid: number
  balance: number
  status: SaleStatus
}

export function SalesTableRow({ sale, currency }: { sale: SaleRow; currency: string }) {
  const balanceColor =
    sale.status === 'paid'
      ? 'text-[var(--success-500)]'
      : sale.status === 'overdue'
        ? 'text-[var(--danger-500)]'
        : 'text-[var(--warning-500)]'

  return (
    <tr className="border-t border-slate-100 transition-colors duration-200 hover:bg-slate-50/60">
      <td className="px-5 py-4">
        <span className="inline-flex rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-700)]">
          #{sale.sale_number}
        </span>
      </td>
      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
              sale.clientAvatarColor,
            )}
          >
            {sale.clientInitials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold leading-5 text-[var(--text-primary)]">
              {sale.clientName}
            </p>
            <p className="truncate text-[13px] leading-4 text-[var(--text-secondary)]">
              {sale.clientEmail ?? 'Sin correo'}
            </p>
          </div>
        </div>
      </td>
      <td className="whitespace-nowrap px-5 py-4 text-sm text-[var(--text-secondary)] tabular-nums">
        {formatDate(sale.saleDate)}
      </td>
      <td className="px-5 py-4 text-right text-sm font-semibold text-[var(--text-primary)] tabular-nums">
        {formatCurrency(sale.total, currency)}
      </td>
      <td className="px-5 py-4 text-right text-sm font-semibold text-[var(--text-primary)] tabular-nums">
        {formatCurrency(sale.paid, currency)}
      </td>
      <td className={cn('px-5 py-4 text-right text-sm font-bold tabular-nums', balanceColor)}>
        {formatCurrency(sale.balance, currency)}
      </td>
      <td className="px-5 py-4">
        <span
          className={cn(
            'inline-flex min-w-[92px] items-center justify-center rounded-full px-2.5 py-1 text-xs font-medium',
            SALE_STATUS_BADGE_CLASS[sale.status],
          )}
        >
          {SALE_STATUS_LABEL[sale.status]}
        </span>
      </td>
      <td className="px-5 py-4">
        <Link
          href={`/dashboard/sales/${sale.id}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] font-semibold text-[var(--text-secondary)] transition-colors duration-200 hover:bg-slate-100 hover:text-[var(--brand-700)]"
          aria-label="Ver detalle de la venta"
        >
          <Eye size={15} />
          Ver
        </Link>
      </td>
    </tr>
  )
}
