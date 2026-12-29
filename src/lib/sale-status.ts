import type { SaleStatus } from '@/types/database'

/** Estados de una venta que aún puede tener saldo por cobrar. */
export const OPEN_SALE_STATUSES: SaleStatus[] = ['pending', 'partial', 'overdue']

type SaleForStatus = {
  status: SaleStatus
  due_date: string | null
  balance: number | null
  paid_amount: number
}

/**
 * Estado real de la venta a la fecha `today` (YYYY-MM-DD en la zona del negocio).
 *
 * La columna `sales.status` solo se recalcula cuando cambia un abono, así que
 * una venta que vence por el paso del tiempo se queda en 'pending' o 'partial'.
 * El vencimiento se deriva aquí de `due_date`; no uses `status === 'overdue'`.
 */
export function getEffectiveSaleStatus(sale: SaleForStatus, today: string): SaleStatus {
  if (!OPEN_SALE_STATUSES.includes(sale.status) || (sale.balance ?? 0) <= 0) return sale.status
  if (sale.due_date && sale.due_date < today) return 'overdue'
  if (sale.status === 'overdue') return sale.paid_amount > 0 ? 'partial' : 'pending'
  return sale.status
}
