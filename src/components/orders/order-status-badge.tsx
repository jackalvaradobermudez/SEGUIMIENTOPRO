import { ORDER_STATUS_BADGE_CLASS, ORDER_STATUS_LABEL, type OrderStatus } from '@/lib/orders'

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`${ORDER_STATUS_BADGE_CLASS[status]} whitespace-nowrap`}>
      {ORDER_STATUS_LABEL[status]}
    </span>
  )
}
