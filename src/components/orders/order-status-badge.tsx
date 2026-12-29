import { ORDER_STATUS_BADGE_CLASS, ORDER_STATUS_LABEL, type OrderStatus } from '@/lib/orders'

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`${ORDER_STATUS_BADGE_CLASS[status]} rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap`}>
      {ORDER_STATUS_LABEL[status]}
    </span>
  )
}
