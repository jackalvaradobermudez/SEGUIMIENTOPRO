import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getEffectiveSaleStatus } from '@/lib/sale-status'
import { todayISO as todayInTz } from '@/lib/time'
import { getWhatsAppMessage } from '@/lib/whatsapp/get-message'
import type { ConsentStatus } from '@/components/clients/consent-card'
import { ClientDetail } from './client-detail'
import type { Metadata } from 'next'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const { data: client } = await supabase
    .from('clients')
    .select('name')
    .eq('id', id)
    .eq('business_id', business.id)
    .single()

  return { title: client ? `${client.name} — SeguimientoPro` : 'Cliente — SeguimientoPro' }
}

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: client } = await supabase
    .from('clients')
    .select(
      'id, business_id, name, phone, email, address, company, id_number, birthday, notes, tags, group_id, consent_token, created_at, updated_at, deleted_at'
    )
    .eq('id', id)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .single()

  if (!client) notFound()

  const { data: groups } = await supabase
    .from('client_groups')
    .select('id, name')
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .order('name', { ascending: true })

  const groupName = client.group_id
    ? ((groups ?? []).find((g) => g.id === client.group_id)?.name ?? null)
    : null

  const sales = await supabase
    .from('sales')
    .select('id, sale_number, sale_date, due_date, total_amount, paid_amount, balance, status')
    .eq('client_id', client.id)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .order('sale_date', { ascending: false })
    .then(({ data }) => data ?? [])

  const saleIds = sales.map((s) => s.id)

  const [{ data: payments }, { data: collectionActions }, { data: reminders }, { data: consents }, { data: productConsents }] =
    await Promise.all([
      supabase
        .from('payments')
        .select('id, sale_id, amount, payment_date, payment_method, receipt_number')
        .eq('business_id', business.id)
        .in('sale_id', saleIds.length > 0 ? saleIds : ['00000000-0000-0000-0000-000000000000'])
        .is('deleted_at', null)
        .order('payment_date', { ascending: false }),
      supabase
        .from('collection_actions')
        .select('*')
        .in('sale_id', saleIds.length > 0 ? saleIds : ['00000000-0000-0000-0000-000000000000'])
        .eq('business_id', business.id)
        .order('action_date', { ascending: false }),
      supabase
        .from('reminders')
        .select('*')
        .eq('business_id', business.id)
        .eq('client_id', client.id)
        .order('remind_at', { ascending: false }),
      supabase
        .from('v_client_consents')
        .select('channel, granted, created_at')
        .eq('client_id', client.id),
      supabase
        .from('v_product_consents')
        .select('channel, granted, created_at')
        .eq('client_id', client.id),
    ])

  // Total debt: excluye canceladas, suma balances (nullable por columna GENERATED)
  const totalDebt = sales
    .filter((s) => s.status !== 'cancelled')
    .reduce((sum, s) => sum + (s.balance ?? 0), 0)

  const completedSales = sales.filter((s) => s.status === 'paid' || s.status === 'partial')

  let onTimePaymentsRatio = 1
  if (completedSales.length > 0) {
    let onTimeCount = 0
    for (const sale of completedSales) {
      // Lo que se pagó de contado no tiene fecha límite: siempre es a tiempo.
      if (!sale.due_date) {
        onTimeCount++
      } else {
        const lastPayment = (payments ?? [])
          .filter((p) => p.sale_id === sale.id)
          .sort((a, b) => b.payment_date.localeCompare(a.payment_date))[0]
        if (lastPayment && lastPayment.payment_date <= sale.due_date) {
          onTimeCount++
        }
      }
    }
    onTimePaymentsRatio = onTimeCount / completedSales.length
  }

  let avgPaymentDays = 0
  if (completedSales.length > 0) {
    let totalDays = 0
    let count = 0
    for (const sale of completedSales) {
      const paymentsForSale = (payments ?? []).filter((p) => p.sale_id === sale.id)
      if (paymentsForSale.length > 0 && sale.due_date) {
        const lastPayment = paymentsForSale.sort((a, b) =>
          b.payment_date.localeCompare(a.payment_date),
        )[0]
        const days = Math.ceil(
          (new Date(lastPayment.payment_date).getTime() -
            new Date(sale.due_date).getTime()) /
            (1000 * 60 * 60 * 24),
        )
        totalDays += Math.max(days, 0)
        count++
      }
    }
    if (count > 0) avgPaymentDays = Math.round(totalDays / count)
  }

  const today = todayInTz(business.timezone)
  const MS_PER_DAY = 1000 * 60 * 60 * 24 // milliseconds per day
  const lastSale = sales[0]
  const daysSinceLastSale = lastSale
    ? Math.floor(
        (new Date().getTime() - new Date(lastSale.sale_date).getTime()) /
          MS_PER_DAY,
      )
    : 0

  const totalPurchased = sales.reduce((sum, s) => sum + s.total_amount, 0)

  const whatsAppMessage = totalDebt > 0
    ? await getWhatsAppMessage('reminder_overdue', {
        clientName: client.name,
        totalDebt,
        currency: business.currency,
      })
    : ''

  return (
    <ClientDetail
      client={client}
      sales={sales.map((s) => ({ ...s, status: getEffectiveSaleStatus(s, today) }))}
      payments={payments ?? []}
      collectionActions={collectionActions ?? []}
      reminders={reminders ?? []}
      totalDebt={totalDebt}
      totalPurchased={totalPurchased}
      onTimePaymentsRatio={onTimePaymentsRatio}
      avgPaymentDays={avgPaymentDays}
      hasPaymentHistory={completedSales.length > 0}
      daysSinceLastSale={daysSinceLastSale}
      currency={business.currency}
      businessName={business.name}
      whatsAppMessage={whatsAppMessage}
      groups={groups ?? []}
      groupName={groupName}
      consents={[
        ...(consents ?? []).map((c) => ({ ...c, purpose: 'payments' as const })),
        ...(productConsents ?? []).map((c) => ({ ...c, purpose: 'products' as const })),
      ].map((c) => ({
        purpose: c.purpose,
        channel: c.channel as ConsentStatus['channel'],
        granted: c.granted === true,
        date: c.created_at!,
      }))}
    />
  )
}