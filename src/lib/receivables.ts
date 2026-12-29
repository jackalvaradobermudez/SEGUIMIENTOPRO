import type { Database } from '@/types/database'

type ReceivableRow = Database['public']['Views']['v_receivables']['Row']

export type SaleReceivable = { id: string; sale_number: number; client_id: string; balance: number }

/** Suma las cuotas de cada venta y ordena por saldo, de mayor a menor. */
export function groupReceivablesBySale(
  rows: (Pick<ReceivableRow, 'sale_id' | 'client_id' | 'balance'> & { sale_number?: number | null })[],
): SaleReceivable[] {
  const bySale = new Map<string, SaleReceivable>()
  for (const row of rows) {
    if (!row.sale_id || !row.client_id) continue
    const entry = bySale.get(row.sale_id) ?? {
      id: row.sale_id,
      sale_number: row.sale_number ?? 0,
      client_id: row.client_id,
      balance: 0,
    }
    entry.balance += row.balance ?? 0
    bySale.set(row.sale_id, entry)
  }
  return [...bySale.values()].sort((a, b) => b.balance - a.balance)
}
