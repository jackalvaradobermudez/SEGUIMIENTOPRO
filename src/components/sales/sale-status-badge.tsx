import { AlertCircle, Ban, Check, Clock } from 'lucide-react'
import { SALE_STATUS_BADGE_CLASS, SALE_STATUS_LABEL } from '@/lib/constants'
import type { SaleStatus } from '@/types/database'

const ICONS: Partial<Record<SaleStatus, typeof Check>> = {
  paid: Check,
  partial: Clock,
  pending: Clock,
  overdue: AlertCircle,
  cancelled: Ban,
}

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  const Icon = ICONS[status]
  return (
    <span className={`${SALE_STATUS_BADGE_CLASS[status]} whitespace-nowrap`}>
      {Icon && <Icon size={13} aria-hidden />}
      {SALE_STATUS_LABEL[status]}
    </span>
  )
}
