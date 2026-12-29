import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { summarizeQuarter } from '@/lib/points'

/** Trimestres del negocio, del más reciente al más antiguo, y el que está en curso. */
export async function getQuarters(supabase: SupabaseClient<Database>, businessId: string, today: string) {
  const { data, error } = await supabase
    .from('v_program_progress')
    .select('*')
    .eq('business_id', businessId)
    .order('starts_on', { ascending: false })
    .limit(8)

  const quarters = (data ?? []).map((row) => summarizeQuarter(row, today))
  return { quarters, current: quarters.find((q) => q.isActive) ?? null, failed: !!error }
}

/** Los campos de puntos aparecen al elegir una compañía o al definir un trimestre. */
export async function usesPoints(supabase: SupabaseClient<Database>, businessId: string) {
  const [{ count }, { data: business }] = await Promise.all([
    supabase.from('program_periods').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
    supabase.from('businesses').select('company').eq('id', businessId).maybeSingle(),
  ])
  return (count ?? 0) > 0 || !!business?.company
}
