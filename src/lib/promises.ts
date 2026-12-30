import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { OPEN_SALE_STATUSES } from '@/lib/sale-status'

type PromiseAction = {
  sale_id: string
  promised_date: string | null
  promised_amount: number | null
  created_at: string
}
type OpenSale = { id: string; sale_number: number; client_id: string; balance: number | null }
type Payment = { sale_id: string; amount: number; created_at: string }

export type BrokenPromise = {
  saleId: string
  saleNumber: number
  clientId: string
  balance: number
  promisedDate: string
  promisedAmount: number | null
}

/**
 * Promesas que ya pasaron y no se cumplieron. De cada venta cuenta solo la última:
 * una fecha nueva reemplaza a la anterior. Pagar el valor prometido también la cumple.
 * `actions` va de la más reciente a la más antigua y `sales` trae solo las que tienen saldo.
 */
export function findBrokenPromises(
  { actions, sales, payments }: { actions: PromiseAction[]; sales: OpenSale[]; payments: Payment[] },
  today: string,
): BrokenPromise[] {
  const latest = new Map<string, PromiseAction>()
  for (const action of actions) if (!latest.has(action.sale_id)) latest.set(action.sale_id, action)

  return sales
    .flatMap((sale) => {
      const promise = latest.get(sale.id)
      if (!promise?.promised_date || promise.promised_date >= today) return []
      const amount = promise.promised_amount || null
      const paid = payments
        .filter((p) => p.sale_id === sale.id && Date.parse(p.created_at) > Date.parse(promise.created_at))
        .reduce((sum, p) => sum + p.amount, 0)
      if (amount && paid >= amount) return []
      return [
        {
          saleId: sale.id,
          saleNumber: sale.sale_number,
          clientId: sale.client_id,
          balance: sale.balance ?? 0,
          promisedDate: promise.promised_date,
          promisedAmount: amount,
        },
      ]
    })
    .sort((a, b) => a.promisedDate.localeCompare(b.promisedDate))
}

export async function loadBrokenPromises(supabase: SupabaseClient<Database>, businessId: string, today: string) {
  const { data: actions } = await supabase
    .from('collection_actions')
    .select('sale_id, promised_date, promised_amount, created_at')
    .eq('business_id', businessId)
    .in('result', ['promised', 'partial_payment', 'rescheduled'])
    .not('promised_date', 'is', null)
    .order('action_date', { ascending: false })
    .order('created_at', { ascending: false })
  if (!actions?.length) return []

  const saleIds = [...new Set(actions.map((a) => a.sale_id))]
  const [{ data: sales }, { data: payments }] = await Promise.all([
    supabase
      .from('sales')
      .select('id, sale_number, client_id, balance')
      .in('id', saleIds)
      .in('status', OPEN_SALE_STATUSES)
      .gt('balance', 0)
      .is('deleted_at', null),
    supabase.from('payments').select('sale_id, amount, created_at').in('sale_id', saleIds).is('deleted_at', null),
  ])
  return findBrokenPromises({ actions, sales: sales ?? [], payments: payments ?? [] }, today)
}
