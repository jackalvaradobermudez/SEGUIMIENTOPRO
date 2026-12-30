import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { actionDateISO, todayISO } from '@/lib/time'
import { shiftISO } from './collection-days'
import { LOOKAHEAD_DAYS, WEEK_DAYS, debtOf, planReminders, type Channel, type ClientReminder } from './plan'

type Client = Pick<Database['public']['Tables']['clients']['Row'], 'id' | 'name' | 'phone' | 'email' | 'consent_token'>

export type DueReminder = ClientReminder & {
  client: Client
  /** null: el cliente todavía no ha decidido. */
  consent: boolean | null
}

/** Lo que toca recordar hoy por un canal, con la autorización de cada cliente. */
export async function loadDueReminders(
  supabase: SupabaseClient<Database>,
  business: { id: string; timezone: string },
  channel: Channel,
  options: { clientId?: string; dueSince?: string; retryFailed?: boolean } = {},
): Promise<DueReminder[]> {
  const today = todayISO(business.timezone)

  let query = supabase
    .from('v_receivables')
    .select('*')
    .eq('business_id', business.id)
    .lte('due_date', shiftISO(today, LOOKAHEAD_DAYS))
  if (options.clientId) query = query.eq('client_id', options.clientId)
  if (options.dueSince) query = query.gte('due_date', options.dueSince)
  const { data: receivables, error } = await query
  if (error) throw new Error(error.message)

  const clientIds = [...new Set(receivables.flatMap((r) => r.client_id ?? []))]
  if (clientIds.length === 0) return []

  const [clients, consents, actions, reminders] = await Promise.all([
    supabase
      .from('clients')
      .select('id, name, phone, email, consent_token')
      .in('id', clientIds)
      .is('deleted_at', null),
    supabase.from('v_client_consents').select('client_id, granted').in('client_id', clientIds).eq('channel', channel),
    supabase
      .from('collection_actions')
      .select('client_id, sale_id, action_date, action_type, promised_date')
      .in('client_id', clientIds)
      // Un día de más: action_date está en UTC y el corte exacto se hace en la zona del negocio.
      .or(`action_date.gte.${shiftISO(today, -WEEK_DAYS - 1)},promised_date.gte.${today}`),
    supabase
      .from('contact_reminders')
      .select('keys, status, paid_claimed_at, paid_claim_closed_at')
      .in('client_id', clientIds)
      .order('created_at', { ascending: false }),
  ])
  // Sin alguno de estos datos no se puede saber si está permitido escribir.
  const failed = clients.error ?? consents.error ?? actions.error ?? reminders.error
  if (failed) throw new Error(failed.message)

  const clientById = new Map(clients.data!.map((c) => [c.id, c]))
  const consentById = new Map(consents.data!.map((c) => [c.client_id, c.granted]))

  const paidClaims = new Map(
    reminders.data!.flatMap((r) =>
      r.paid_claimed_at && !r.paid_claim_closed_at
        ? r.keys.map((key): [string, string] => [debtOf(key), actionDateISO(r.paid_claimed_at!, business.timezone)])
        : [],
    ),
  )
  const { retryFailed = true } = options

  return planReminders({
    receivables,
    contacts: actions.data!.map((a) => ({
      clientId: a.client_id,
      saleId: a.sale_id,
      date: actionDateISO(a.action_date, business.timezone),
      type: a.action_type,
      promisedDate: a.promised_date,
    })),
    sentKeys: new Set(reminders.data!.flatMap((r) => (r.status === 'failed' && retryFailed ? [] : r.keys))),
    paidClaims,
    channel,
    today,
  }).flatMap((reminder) => {
    const client = clientById.get(reminder.clientId)
    return client ? [{ ...reminder, client, consent: consentById.get(reminder.clientId) ?? null }] : []
  })
}

/** Registra el recordatorio en el historial. Devuelve null si ya se había enviado. */
export async function logReminder(
  supabase: SupabaseClient<Database>,
  businessId: string,
  channel: Channel,
  reminder: ClientReminder,
  notes: string,
): Promise<string | null> {
  const { data, error } = await supabase.rpc('log_reminder', {
    p_business_id: businessId,
    p_client_id: reminder.clientId,
    p_channel: channel,
    p_keys: reminder.items.map((i) => i.key),
    p_sale_ids: [...new Set(reminder.items.map((i) => i.saleId))],
    p_notes: notes,
  })
  if (error) throw new Error(error.message)
  return data
}
