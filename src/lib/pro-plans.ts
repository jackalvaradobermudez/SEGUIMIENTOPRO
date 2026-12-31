import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { formatCurrency } from '@/lib/utils'

export type ProPeriod = 'monthly' | 'annual'

/** Precios de PRO. Para cambiar uno basta con cambiarlo aquí. */
export const MONTHLY_PRICE = 29_900
/** El primer año de cada negocio. Las renovaciones anuales pagan ANNUAL_PRICE. */
export const ANNUAL_LAUNCH_PRICE = 149_000
export const ANNUAL_PRICE = 299_000

const MONTH_DAYS = 30
const YEAR_DAYS = 365

export const cop = (value: number) => formatCurrency(value, 'COP')

export const isProPeriod = (value: unknown): value is ProPeriod => value === 'monthly' || value === 'annual'

export function proPrice(period: ProPeriod, paidAnnualBefore: boolean): number {
  if (period === 'monthly') return MONTHLY_PRICE
  return paidAnnualBefore ? ANNUAL_PRICE : ANNUAL_LAUNCH_PRICE
}

/** Lo que se ahorra en un año frente a pagar cada mes. */
export const annualSaving = (annualPrice: number) => MONTHLY_PRICE * 12 - annualPrice

/** Días que compra un monto pagado, o null si no es el precio exacto de ningún plan. */
export function daysForAmount(amountInCents: number): number | null {
  if (amountInCents === MONTHLY_PRICE * 100) return MONTH_DAYS
  if (amountInCents === ANNUAL_LAUNCH_PRICE * 100 || amountInCents === ANNUAL_PRICE * 100) return YEAR_DAYS
  return null
}

/** Si el negocio ya pagó un año antes: el precio de lanzamiento vale una sola vez. */
export async function hasPaidAnnual(supabase: SupabaseClient<Database>, businessId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('payment_transactions')
    .select('id', { count: 'exact', head: true })
    .eq('business_id', businessId)
    .eq('status', 'approved')
    .in('amount_in_cents', [ANNUAL_LAUNCH_PRICE * 100, ANNUAL_PRICE * 100])
  if (error) throw new Error(error.message)
  return (count ?? 0) > 0
}
