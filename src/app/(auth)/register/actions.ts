'use server'

import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Verifica si un email ya existe en auth.users usando el cliente admin
 * (service_role). Se usa en el flujo de registro para, en vez de intentar
 * crear una cuenta duplicada, avisar y ofrecer restablecer la contraseña.
 */
export async function emailAlreadyExists(email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase()
  if (!normalized) return false

  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
  if (error || !data) return false

  return (data.users ?? []).some((u) => u.email?.toLowerCase() === normalized)
}
