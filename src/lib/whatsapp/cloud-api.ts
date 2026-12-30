import { createHmac, timingSafeEqual } from 'node:crypto'
import { TEMPLATE_LANGUAGE, type TemplateMessage } from './templates'

const API_URL = 'https://graph.facebook.com/v26.0'

/** El envío solo funciona con estas variables y CRON_SECRET (ver .env.example). */
export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_APP_SECRET && process.env.CRON_SECRET)
}

/**
 * Problemas de la cuenta, el pago o la plantilla: fallarían igual con todos los clientes,
 * e insistir empeora la calificación del número. Códigos: referencia de errores de la API de Meta.
 */
const ACCOUNT_ERRORS: Record<number, string> = {
  10: 'La aplicación no tiene permiso para enviar mensajes.',
  190: 'La conexión con Meta venció.',
  200: 'La aplicación no tiene permiso para enviar mensajes.',
  368: 'Meta restringió la cuenta por una infracción de sus políticas.',
  130497: 'Meta no permite que esta cuenta escriba a este país.',
  131031: 'Meta bloqueó la cuenta.',
  131042: 'Hay un problema con el medio de pago en Meta.',
  131048: 'WhatsApp limitó el número porque varias personas lo reportaron o bloquearon.',
  132000: 'La plantilla del mensaje no coincide con la aprobada.',
  132001: 'La plantilla del mensaje no existe o no está aprobada.',
  132012: 'La plantilla del mensaje no coincide con la aprobada.',
  132015: 'Meta pausó la plantilla por baja calidad.',
  132016: 'Meta desactivó la plantilla por baja calidad.',
  133010: 'El número no está registrado en la API de WhatsApp.',
}

export const accountErrorReason = (code: number | null | undefined): string | null =>
  (code && ACCOUNT_ERRORS[code]) || null

export class WhatsAppError extends Error {
  constructor(
    readonly status: number,
    readonly code: number | null,
  ) {
    super(`WhatsApp respondió ${status}, código ${code ?? 'desconocido'}`)
  }
  /** Meta lo rechazó, así que con seguridad no salió. Un 5xx deja la duda. */
  get rejected() {
    return this.status >= 400 && this.status < 500
  }
}

async function post(phoneNumberId: string, body: object): Promise<string | null> {
  const response = await fetch(`${API_URL}/${encodeURIComponent(phoneNumberId)}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...body }),
    signal: AbortSignal.timeout(15_000),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new WhatsAppError(response.status, data?.error?.code ?? null)
  return data?.messages?.[0]?.id ?? null
}

/** Meta devuelve `reminderId` en cada estado y en cada botón: así se sabe a qué cobro responde. */
export function sendReminderTemplate(params: {
  phoneNumberId: string
  to: string
  reminderId: string
  message: TemplateMessage
}): Promise<string | null> {
  const { phoneNumberId, to, reminderId, message } = params
  return post(phoneNumberId, {
    to,
    type: 'template',
    biz_opaque_callback_data: reminderId,
    template: {
      name: message.name,
      language: { code: TEMPLATE_LANGUAGE },
      components: [
        { type: 'body', parameters: message.params.map((text) => ({ type: 'text', text })) },
        ...['paid', 'stop'].map((action, index) => ({
          type: 'button',
          sub_type: 'quick_reply',
          index: String(index),
          parameters: [{ type: 'payload', payload: `${action}:${reminderId}` }],
        })),
      ],
    },
  })
}

export function sendText(phoneNumberId: string, to: string, text: string): Promise<string | null> {
  return post(phoneNumberId, { to, type: 'text', text: { body: text } })
}

export function verifySignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET
  if (!secret || !header) return false
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`)
  const received = Buffer.from(header)
  return expected.length === received.length && timingSafeEqual(expected, received)
}
