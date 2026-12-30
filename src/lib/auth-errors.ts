const MESSAGES: Record<string, string> = {
  weak_password: 'Esa contraseña es fácil de adivinar o apareció en filtraciones de otros sitios. Elige otra.',
  same_password: 'La nueva contraseña debe ser diferente a la actual.',
  over_email_send_rate_limit: 'Se enviaron demasiados correos. Espera unos minutos e intenta de nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
  email_address_invalid: 'Ese correo no es válido.',
}

/** Mensaje en español de un error de Supabase Auth. */
export function authErrorMessage(error: { code?: string }, fallback: string) {
  return MESSAGES[error.code ?? ''] ?? fallback
}
