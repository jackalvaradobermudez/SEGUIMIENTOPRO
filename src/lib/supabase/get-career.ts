import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { discountTiers, monthlyPrizes, summarizeCircle } from '@/lib/monthly'
import { findProgram, getActivityStatus, summarizeOrderMonths } from '@/lib/career'

/** Perfil de consultora con su rango y su estatus. Es null en un negocio general. */
export async function getCareer(supabase: SupabaseClient<Database>, businessId: string, today: string) {
  const { data: profile } = await supabase
    .from('businesses')
    .select(
      'currency, company, company_country, company_joined_on, last_active_order_on, active_order_points, national_area, order_minimums, circle_months, circle_until',
    )
    .eq('id', businessId)
    .maybeSingle()
  if (!profile?.company) return null

  const program = findProgram(profile.company, profile.company_country)
  const minPoints = Number(profile.active_order_points ?? program?.activeOrderPoints ?? 0)

  const [{ data: history, error: historyError }, { data: orders, error: ordersError }] = await Promise.all([
    supabase.from('rank_history').select('id, rank, since').eq('business_id', businessId).order('since', { ascending: false }),
    program
      ? supabase
          .from('v_supplier_orders')
          .select('id, order_date, points, missing_points_items, subtotal, discount_percent')
          .eq('business_id', businessId)
          .order('order_date', { ascending: false })
      : { data: null, error: null },
  ])

  const { lastActiveOn, unclearDates, pointsThisMonth } = summarizeOrderMonths(orders ?? [], minPoints, today)
  // El más reciente entre los pedidos registrados y el que se escribió a mano.
  const lastOrderOn = [lastActiveOn, profile.last_active_order_on].filter((d) => d != null).sort().at(-1) ?? null

  // Los montos del programa solo sirven en su moneda, y sin los pedidos no se sabe nada del mes.
  const tiers = program && profile.currency === program.currency ? discountTiers(program.discounts, profile.order_minimums) : []
  const declared =
    profile.circle_months && profile.circle_until ? { months: profile.circle_months, until: profile.circle_until } : null

  const rankIndex = program?.ranks.findIndex((r) => r.name === history?.[0]?.rank) ?? -1

  return {
    profile,
    program,
    minPoints,
    history: history ?? [],
    rank: history?.[0] ?? null,
    nextRank: rankIndex >= 0 ? (program?.ranks[rankIndex + 1] ?? null) : null,
    // Solo se calcula donde se conocen las reglas y se pudieron leer los pedidos.
    status: program && !ordersError ? getActivityStatus(lastOrderOn, profile.company_joined_on, today) : null,
    lastOrderOn,
    pointsThisMonth,
    // Solo importan los meses posteriores al último que cuenta.
    unclearMonths: unclearDates.filter((d) => !lastOrderOn || d.slice(0, 7) > lastOrderOn.slice(0, 7)).length,
    orders: orders ?? [],
    tiers,
    month:
      program && orders
        ? {
            today,
            circle: tiers.length > 0 ? summarizeCircle(orders, tiers[0], declared, program.circle.prizeMonths, today) : null,
            prizes: monthlyPrizes(pointsThisMonth, program.monthlyPrize.points),
          }
        : null,
    failed: !!historyError || !!ordersError,
  }
}

export type Career = NonNullable<Awaited<ReturnType<typeof getCareer>>>
