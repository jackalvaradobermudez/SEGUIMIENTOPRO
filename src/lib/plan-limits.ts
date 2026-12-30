import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { startOfMonthISO } from '@/lib/time'

export const FREE_PLAN_LIMITS = {
  clients: 20,
  products: 15,
  salesPerMonth: 30,
} as const

const UPGRADE_HINT = 'Actualiza a PRO en Configuración → Plan para continuar.'

/** Mensaje de los topes que aplica la base de datos (migración 037), o null si el error es otro. */
export function planLimitMessage(error: { message: string } | null): string | null {
  const table = /plan_limit_(clients|products|sales)/.exec(error?.message ?? '')?.[1]
  if (!table) return null
  if (table === 'clients') return `El plan Gratis permite hasta ${FREE_PLAN_LIMITS.clients} clientes. ${UPGRADE_HINT}`
  if (table === 'products') return `El plan Gratis permite hasta ${FREE_PLAN_LIMITS.products} productos. ${UPGRADE_HINT}`
  return `El plan Gratis permite hasta ${FREE_PLAN_LIMITS.salesPerMonth} ventas al mes. ${UPGRADE_HINT}`
}

type Business = { id: string; plan: string; timezone?: string }

/** Cuenta cuántos registros más puede crear un negocio del plan gratis antes de bloquear. */
export async function checkClientLimit(
  supabase: SupabaseClient<Database>,
  business: Business,
): Promise<{ error: string } | null> {
  if (business.plan === 'pro') return null

  const { count } = await supabase
    .from('clients')
    .select('id', { count: 'exact', head: true })
    .eq('business_id', business.id)
    .is('deleted_at', null)

  if ((count ?? 0) >= FREE_PLAN_LIMITS.clients) {
    return { error: `El plan Gratis permite hasta ${FREE_PLAN_LIMITS.clients} clientes. ${UPGRADE_HINT}` }
  }
  return null
}

export async function checkProductLimit(
  supabase: SupabaseClient<Database>,
  business: Business,
): Promise<{ error: string } | null> {
  if (business.plan === 'pro') return null

  const { count } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('business_id', business.id)
    .is('deleted_at', null)

  if ((count ?? 0) >= FREE_PLAN_LIMITS.products) {
    return { error: `El plan Gratis permite hasta ${FREE_PLAN_LIMITS.products} productos. ${UPGRADE_HINT}` }
  }
  return null
}

export async function checkMonthlySalesLimit(
  supabase: SupabaseClient<Database>,
  business: Business,
): Promise<{ error: string } | null> {
  if (business.plan === 'pro') return null

  const monthStart = startOfMonthISO(business.timezone ?? 'America/Bogota')

  const { count } = await supabase
    .from('sales')
    .select('id', { count: 'exact', head: true })
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .gte('sale_date', monthStart)

  if ((count ?? 0) >= FREE_PLAN_LIMITS.salesPerMonth) {
    return { error: `El plan Gratis permite hasta ${FREE_PLAN_LIMITS.salesPerMonth} ventas al mes. ${UPGRADE_HINT}` }
  }
  return null
}
