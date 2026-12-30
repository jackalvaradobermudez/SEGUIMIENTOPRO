import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { whatsAppDigits } from '@/lib/utils'
import { accountErrorReason, sendText } from './cloud-api'
import { pauseSender } from './run-reminders'

type Admin = ReturnType<typeof createAdminClient>
type Sender = { business_id: string; phone_number_id: string; contact_phone: string; business: { name: string } }

const statusSchema = z.object({
  status: z.string(),
  biz_opaque_callback_data: z.string().optional(),
  errors: z.array(z.object({ code: z.number() })).optional(),
})
const messageSchema = z.object({
  from: z.string().optional(),
  timestamp: z.string(),
  type: z.string(),
  button: z.object({ payload: z.string() }).optional(),
  text: z.object({ body: z.string() }).optional(),
})
const eventSchema = z.object({
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          field: z.string(),
          value: z.object({
            metadata: z.object({ phone_number_id: z.string() }).optional(),
            statuses: z.array(statusSchema).optional(),
            messages: z.array(messageSchema).optional(),
          }),
        }),
      ),
    }),
  ),
})
type Message = z.infer<typeof messageSchema>

const check = (error: { message: string } | null) => {
  if (error) throw new Error(error.message)
}

/** Lo que un cliente escribe para no recibir más avisos, aunque no toque el botón. */
export function isStopText(text: string): boolean {
  const plain = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
  return (
    /^(stop|baja|cancelar|parar|detener|salir)( por favor)?$/.test(plain) ||
    /\bno (mas|quiero|deseo)\b.*\b(avisos?|mensajes?|recordatorios?)\b/.test(plain) ||
    /\bno me (vuelvan? a )?(escriban?|escribas|escribir|envien?|envies|enviar|manden?|mandes|mandar)\b/.test(plain) ||
    /\b(dejen?|deja) de (escribir|enviar|mandar)/.test(plain)
  )
}

/** Los estados pueden llegar desordenados: "entregado" no debe tapar "leído". */
const REPLACES: Record<string, string[]> = {
  sent: ['logged'],
  delivered: ['logged', 'sent'],
  read: ['logged', 'sent', 'delivered'],
  failed: ['logged', 'sent'],
}

async function handleStatus(admin: Admin, sender: Sender, event: z.infer<typeof statusSchema>) {
  const id = event.biz_opaque_callback_data
  const previous = REPLACES[event.status]
  if (!previous || !z.uuid().safeParse(id).success) return

  const code = event.errors?.[0]?.code ?? null
  const { data, error } = await admin
    .from('contact_reminders')
    .update({ status: event.status, error_code: code })
    .eq('id', id!)
    .eq('business_id', sender.business_id)
    .in('status', previous)
    .select('id')
  check(error)
  if (event.status !== 'failed' || data!.length === 0) return

  // No hubo contacto: la gestión sale del historial y el cobro vuelve a la lista del negocio.
  check((await admin.from('collection_actions').delete().eq('reminder_id', id!)).error)
  const reason = accountErrorReason(code)
  if (reason) await pauseSender(admin, sender.business_id, reason)
}

async function findReminder(admin: Admin, sender: Sender, message: Message, reminderId: string | undefined) {
  let query = admin
    .from('contact_reminders')
    .select('id, client_id, to_phone')
    .eq('business_id', sender.business_id)
    .eq('automatic', true)
  if (reminderId) query = query.eq('id', reminderId)
  else if (message.from) query = query.eq('to_phone', whatsAppDigits(message.from))
  else return null
  const { data, error } = await query.order('created_at', { ascending: false }).limit(1).maybeSingle()
  check(error)
  return data
}

/** Retira la autorización, salvo que el cliente la haya vuelto a dar después de escribir. */
async function revoke(admin: Admin, sender: Sender, clientId: string, phone: string | null, at: Date): Promise<boolean> {
  const { data: current, error } = await admin
    .from('v_client_consents')
    .select('granted, created_at')
    .eq('client_id', clientId)
    .eq('channel', 'whatsapp')
    .maybeSingle()
  check(error)
  // Meta redondea la hora del mensaje al segundo.
  if (!current?.granted || Date.parse(current.created_at!) >= at.getTime() + 1000) return false
  const insert = await admin.from('contact_consents').insert({
    business_id: sender.business_id,
    client_id: clientId,
    channel: 'whatsapp',
    granted: false,
    source: 'whatsapp_reply',
    contact: phone,
  })
  check(insert.error)
  return true
}

async function handleMessage(admin: Admin, sender: Sender, message: Message) {
  const [, action, payloadId] = message.button?.payload.match(/^(paid|stop):([0-9a-f-]{36})$/) ?? []
  const reminder = await findReminder(admin, sender, message, payloadId)
  if (!reminder) return

  const at = new Date(Number(message.timestamp) * 1000)
  const name = sender.business.name
  const contact = `https://wa.me/${whatsAppDigits(sender.contact_phone)}`
  let reply: string | null = null

  if (action === 'stop' || (message.text && isStopText(message.text.body))) {
    if (await revoke(admin, sender, reminder.client_id, reminder.to_phone, at)) {
      reply = `Listo. No te enviaremos más recordatorios por WhatsApp. Si quieres hablar con ${name}, escribe a ${contact}`
    }
  } else if (action === 'paid') {
    const { data, error } = await admin
      .from('contact_reminders')
      .update({ paid_claimed_at: at.toISOString() })
      .eq('id', reminder.id)
      .is('paid_claimed_at', null)
      .select('id')
    check(error)
    if (data!.length > 0) {
      reply = `Gracias por avisar. ${name} revisará tu pago y no te recordaremos este cobro mientras tanto. Si quieres, envía el comprobante a ${contact}`
    }
  } else {
    // Una sola respuesta por recordatorio, también si Meta repite el evento.
    const { data, error } = await admin
      .from('contact_reminders')
      .update({ auto_replied_at: new Date().toISOString() })
      .eq('id', reminder.id)
      .is('auto_replied_at', null)
      .select('id')
    check(error)
    if (data!.length > 0) {
      reply = `Este número solo envía avisos y nadie lee las respuestas. Para hablar con ${name}, escribe a ${contact}`
    }
  }

  const to = message.from ?? reminder.to_phone
  if (!reply || !to) return
  try {
    await sendText(sender.phone_number_id, to, reply)
  } catch (e) {
    // Lo que pidió el cliente ya quedó guardado; repetir el evento no ayudaría.
    console.error('[whatsapp] respuesta', e instanceof Error ? e.message : e)
  }
}

export async function handleWhatsAppEvent(payload: unknown): Promise<void> {
  const parsed = eventSchema.safeParse(payload)
  if (!parsed.success) return
  const admin = createAdminClient()

  for (const { field, value } of parsed.data.entry.flatMap((e) => e.changes)) {
    if (field !== 'messages' || !value.metadata) continue
    const { data: sender, error } = await admin
      .from('whatsapp_senders')
      .select('business_id, phone_number_id, contact_phone, business:businesses!inner(name)')
      .eq('phone_number_id', value.metadata.phone_number_id)
      .maybeSingle()
    check(error)
    if (!sender) continue
    for (const status of value.statuses ?? []) await handleStatus(admin, sender, status)
    for (const message of value.messages ?? []) await handleMessage(admin, sender, message)
  }
}
