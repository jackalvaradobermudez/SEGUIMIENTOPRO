'use server'

import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { createAdminClient } from '@/lib/supabase/admin'

export async function deleteAccountAction() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'No hay sesión activa.' }
  }

  // 1. Eliminar el negocio (ON DELETE CASCADE elimina clientes, productos, ventas, etc.)
  // Con el cliente admin: una sesión de usuario no puede borrar negocios (migración 037).
  const admin = createAdminClient()
  const { error: delBusiness } = await admin
    .from('businesses')
    .delete()
    .eq('id', business.id)
    .eq('user_id', user.id)

  if (delBusiness) {
    return { error: 'No se pudo eliminar tu negocio. Intenta de nuevo.' }
  }

  // 2. Eliminar el usuario de Auth (service_role)
  const { error: delUser } = await admin.auth.admin.deleteUser(user.id)

  if (delUser) {
    return { error: 'Tu negocio se eliminó, pero no se pudo eliminar tu cuenta. Contacta soporte.' }
  }

  return { success: true }
}
