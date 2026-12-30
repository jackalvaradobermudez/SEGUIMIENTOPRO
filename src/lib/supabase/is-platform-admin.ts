import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

/** El catálogo es de todos los negocios: solo lo cambia quien administra la plataforma. */
export async function isPlatformAdmin(supabase: SupabaseClient<Database>) {
  // La política de la tabla solo deja ver la fila propia.
  const { data } = await supabase.from('platform_admins').select('user_id').maybeSingle()
  return !!data
}
