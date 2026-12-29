import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { findProgram, getActivityStatus, summarizeOrderMonths } from '@/lib/career'

/** Perfil de consultora con su rango y su estatus. Es null en un negocio general. */
export async function getCareer(supabase: SupabaseClient<Database>, businessId: string, today: string) {
  const { data: profile } = await supabase
    .from('businesses')
    .select('company, company_country, company_joined_on, last_active_order_on, active_order_points')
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
          .select('order_date, points, missing_points_items')
          .eq('business_id', businessId)
          .order('order_date', { ascending: false })
      : { data: null, error: null },
  ])

  const { lastActiveOn, unclearDates, pointsThisMonth } = summarizeOrderMonths(orders ?? [], minPoints, today)
  // El más reciente entre los pedidos registrados y el que se escribió a mano.
  const lastOrderOn = [lastActiveOn, profile.last_active_order_on].filter((d) => d != null).sort().at(-1) ?? null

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
    failed: !!historyError || !!ordersError,
  }
}

export type Career = NonNullable<Awaited<ReturnType<typeof getCareer>>>
