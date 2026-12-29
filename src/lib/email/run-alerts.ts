import { createAdminClient } from '@/lib/supabase/admin'
import { todayISO } from '@/lib/time'
import { isCollectionDay, isMonday, shiftISO } from '@/lib/reminders/collection-days'
import { loadDueReminders, logReminder } from '@/lib/reminders/load'
import { clientAlertEmail, weeklySummaryEmail } from './messages'
import { sendEmail } from './send'

/** El último aviso es a los 10 días; una semana de margen cubre festivos y fallos sin escribir por deudas viejas. */
const MAX_OVERDUE_DAYS = 17

type Admin = ReturnType<typeof createAdminClient>
type Business = {
  id: string
  user_id: string
  name: string
  currency: string
  timezone: string
  email_client_alerts: boolean
  email_weekly_summary: boolean
}

/** Reserva las claves nuevas. La restricción UNIQUE evita que dos ejecuciones repitan un correo. */
async function claim(admin: Admin, businessId: string, keys: string[]): Promise<Set<string>> {
  const { data, error } = await admin
    .from('email_log')
    .upsert(
      keys.map((dedupe_key) => ({ business_id: businessId, dedupe_key })),
      { onConflict: 'dedupe_key', ignoreDuplicates: true },
    )
    .select('dedupe_key')
  if (error) throw new Error(error.message)
  return new Set(data.map((row) => row.dedupe_key))
}

async function sendOrRelease(admin: Admin, keys: string[], send: () => Promise<void>): Promise<void> {
  try {
    await send()
  } catch (error) {
    await admin.from('email_log').delete().in('dedupe_key', keys)
    throw error
  }
}

async function sendClientAlerts(admin: Admin, business: Business, ownerEmail: string | undefined, today: string) {
  const result = { sent: 0, failed: 0 }
  // Un solo correo por cliente y día, aunque deba varias ventas o cuotas.
  const reminders = await loadDueReminders(admin, business, 'email', { dueSince: shiftISO(today, -MAX_OVERDUE_DAYS) })

  for (const reminder of reminders) {
    const { client } = reminder
    const email = client.email?.trim()
    if (!email || !reminder.consent || reminder.block) continue
    try {
      const id = await logReminder(admin, business.id, 'email', reminder, 'Recordatorio automático por correo')
      if (!id) continue

      try {
        await sendEmail({
          to: email,
          fromName: business.name,
          replyTo: ownerEmail,
          idempotencyKey: `client:${client.id}:${today}:${reminder.items.length}`,
          content: clientAlertEmail({
            clientName: client.name,
            businessName: business.name,
            currency: business.currency,
            today,
            items: reminder.items.map((i) => ({
              sale_number: i.saleNumber,
              installment_number: i.installmentNumber,
              installment_count: i.installmentCount,
              due_date: i.dueDate,
              balance: i.balance,
            })),
          }),
        })
      } catch (error) {
        await admin.from('contact_reminders').delete().eq('id', id)
        throw error
      }
      result.sent++
    } catch (e) {
      console.error('[email-alerts] cliente', client.id, e instanceof Error ? e.message : e)
      result.failed++
    }
  }
  return result
}

async function sendWeeklySummary(admin: Admin, business: Business, ownerEmail: string, today: string) {
  const weekEnd = shiftISO(today, 6)
  const { data: receivables, error } = await admin
    .from('v_receivables')
    .select('due_date, balance')
    .eq('business_id', business.id)
    .lte('due_date', weekEnd)
  if (error) throw new Error(error.message)

  const key = `weekly:${business.id}:${today}`
  const claimed = await claim(admin, business.id, [key])
  if (claimed.size === 0) return false

  const overdue = receivables.filter((r) => r.due_date! < today)
  const due = receivables.filter((r) => r.due_date! >= today)
  const sum = (rows: { balance: number | null }[]) => rows.reduce((acc, r) => acc + (r.balance ?? 0), 0)

  await sendOrRelease(admin, [key], () =>
    sendEmail({
      to: ownerEmail,
      fromName: 'SeguimientoPro',
      idempotencyKey: key,
      content: weeklySummaryEmail({
        businessName: business.name,
        currency: business.currency,
        weekEnd,
        dueCount: due.length,
        dueAmount: sum(due),
        overdueCount: overdue.length,
        overdueAmount: sum(overdue),
      }),
    }),
  )
  return true
}

export async function runEmailAlerts() {
  const admin = createAdminClient()
  const totals = { businesses: 0, sent: 0, failed: 0 }

  const { data: businesses, error } = await admin
    .from('businesses')
    .select('id, user_id, name, currency, timezone, email_client_alerts, email_weekly_summary')
    .is('deleted_at', null)
    .or('email_client_alerts.eq.true,email_weekly_summary.eq.true')
  if (error) throw new Error(error.message)

  for (const business of businesses) {
    totals.businesses++
    const today = todayISO(business.timezone)
    try {
      const { data: owner } = await admin.auth.admin.getUserById(business.user_id)
      const ownerEmail = owner.user?.email

      if (business.email_client_alerts && isCollectionDay(today)) {
        const { sent, failed } = await sendClientAlerts(admin, business, ownerEmail, today)
        totals.sent += sent
        totals.failed += failed
      }
      if (business.email_weekly_summary && ownerEmail && isMonday(today)) {
        if (await sendWeeklySummary(admin, business, ownerEmail, today)) totals.sent++
      }
    } catch (e) {
      console.error('[email-alerts] negocio', business.id, e instanceof Error ? e.message : e)
      totals.failed++
    }
  }
  return totals
}
