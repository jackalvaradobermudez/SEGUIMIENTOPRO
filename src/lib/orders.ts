export type OrderStatus = 'pending' | 'received'

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Por recibir',
  received: 'Recibido',
}

export const ORDER_STATUS_BADGE_CLASS: Record<OrderStatus, string> = {
  pending: 'badge-pending',
  received: 'badge-paid',
}

type Line = { quantity: unknown; unit_price: unknown; unit_points?: unknown }

/** Total, unidades y puntos de un pedido mientras se escribe. */
export function orderTotals(items: Line[], discountPercent: number) {
  let subtotal = 0
  let units = 0
  let points = 0
  for (const item of items) {
    const quantity = Number(item.quantity) || 0
    units += quantity
    subtotal += quantity * (Number(item.unit_price) || 0)
    points += quantity * (Number(item.unit_points) || 0)
  }
  return { subtotal, units, points, total: Math.round(subtotal * (100 - discountPercent)) / 100 }
}
