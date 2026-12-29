import { siteConfig } from '@/lib/seo'
import type { Channel } from './plan'

export const CHANNEL_LABEL: Record<Channel, string> = { whatsapp: 'WhatsApp', email: 'Correo electrónico' }

/** Texto que ve el cliente y que se guarda junto a su decisión. */
export function consentText(businessName: string): string {
  return (
    `Autorizo a ${businessName} a enviarme recordatorios de mis pagos solo por los medios que marque aquí. ` +
    'Puedo cambiar o retirar esta autorización cuando quiera desde este mismo enlace.'
  )
}

export const consentUrl = (token: string) => `${siteConfig.url}/autorizar/${token}`

export function consentRequestMessage(clientName: string, businessName: string, token: string): string {
  return (
    `Hola, ${clientName}. Te escribe ${businessName}. ¿Nos autorizas a enviarte recordatorios de tus pagos? ` +
    `Tú eliges por qué medio, y puedes retirarla cuando quieras: ${consentUrl(token)}`
  )
}
