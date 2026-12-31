import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { formatCurrency } from '@/lib/utils'
import { todayISO as todayInTz, startOfMonthISO, startOfPrevMonthISO } from '@/lib/time'
import { getEffectiveSaleStatus } from '@/lib/sale-status'
import { isDraft } from '@/lib/form-draft'
import { DRAFTS_KEY, type DraftRow } from './drafts'
import SalesPageClient from './sales-page-client'
import type { SaleRow } from '@/components/dashboard/sales-table-row'

export const metadata: Metadata = { title: 'Ventas — SeguimientoPro' }

const AVATAR_COLORS = [
  'bg-violet-500',
  'bg-emerald-500',
  'bg-violet-600',
  'bg-orange-500',
  'bg-sky-500',
  'bg-rose-500',
  'bg-teal-500',
  'bg-indigo-500',
]

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function avatarColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

export default async function SalesPage({ searchParams }: PageProps<'/dashboard/sales'>) {
  const { ver } = await searchParams
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const today = todayInTz(business.timezone)
  const monthStartISO = startOfMonthISO(business.timezone)
  const prevMonthStartISO = startOfPrevMonthISO(business.timezone)

  const [
    { data: salesRaw },
    { data: clients },
    { data: monthPayments },
    { data: prevMonthSales },
    { data: prevMonthPayments },
    { data: overdueReceivables },
    { data: draftRows },
  ] = await Promise.all([
    supabase
      .from('sales')
      .select('id, sale_number, sale_date, due_date, total_amount, paid_amount, balance, status, client_id')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('clients')
      .select('id, name, email')
      .eq('business_id', business.id)
      .is('deleted_at', null),
    supabase
      .from('payments')
      .select('amount')
      .eq('business_id', business.id)
      .gte('payment_date', monthStartISO)
      .is('deleted_at', null),
    supabase
      .from('sales')
      .select('total_amount, status')
      .eq('business_id', business.id)
      .gte('sale_date', prevMonthStartISO)
      .lt('sale_date', monthStartISO)
      .is('deleted_at', null)
      .neq('status', 'cancelled'),
    supabase
      .from('payments')
      .select('amount')
      .eq('business_id', business.id)
      .gte('payment_date', prevMonthStartISO)
      .lt('payment_date', monthStartISO)
      .is('deleted_at', null),
    supabase
      .from('v_receivables')
      .select('balance')
      .eq('business_id', business.id)
      .lt('due_date', today),
    supabase
      .from('sale_drafts')
      .select('id, data, updated_at')
      .eq('business_id', business.id)
      .order('updated_at', { ascending: false })
      .limit(100),
  ])

  const clientMap = new Map((clients ?? []).map((c) => [c.id, c]))

  const sales = (salesRaw ?? []).map((s) => ({ ...s, status: getEffectiveSaleStatus(s, today) }))

  const rows: SaleRow[] = sales.map((s) => {
    const client = clientMap.get(s.client_id)
    const clientName = client?.name ?? 'Cliente eliminado'
    return {
      id: s.id,
      sale_number: s.sale_number,
      clientName,
      clientEmail: client?.email ?? null,
      clientInitials: initials(clientName),
      clientAvatarColor: avatarColor(clientName),
      saleDate: s.sale_date,
      total: s.total_amount,
      paid: s.paid_amount,
      balance: s.balance ?? 0,
      status: s.status,
    }
  })

  const editedAt = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: business.timezone })
  const drafts: DraftRow[] = (draftRows ?? []).flatMap(({ id, data, updated_at }) => {
    if (!isDraft(data)) return []
    const items = data.values.items.filter((item) => item.description)
    return [
      {
        id,
        draft: data,
        clientName: clientMap.get(data.values.client_id ?? '')?.name ?? null,
        products: items.map((item) => item.description),
        units: items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
        total: data.total ?? 0,
        editedAt: editedAt.format(new Date(updated_at)),
      },
    ]
  })

  const activeSales = sales.filter((s) => s.status !== 'cancelled')

  const monthTotal = activeSales
    .filter((s) => s.sale_date >= monthStartISO)
    .reduce((sum, s) => sum + s.total_amount, 0)

  const monthCollected = (monthPayments ?? []).reduce((sum, p) => sum + p.amount, 0)

  const pendingBalance = activeSales
    .filter((s) => s.status !== 'paid')
    .reduce((sum, s) => sum + (s.balance ?? 0), 0)

  const overdueCount = activeSales.filter((s) => s.status === 'overdue').length
  const overdueAmount = (overdueReceivables ?? []).reduce((sum, s) => sum + (s.balance ?? 0), 0)

  const prevMonthTotal = (prevMonthSales ?? []).reduce((sum, s) => sum + s.total_amount, 0)
  const prevMonthCollected = (prevMonthPayments ?? []).reduce((sum, p) => sum + p.amount, 0)

  const delta = (current: number, previous: number) => {
    if (previous === 0) return null
    const change = Math.round(((current - previous) / previous) * 100)
    return { text: `${change >= 0 ? '+' : ''}${change}%`, positive: change >= 0 }
  }

  const kpis = {
    monthTotal: formatCurrency(monthTotal, business.currency),
    monthCollected: formatCurrency(monthCollected, business.currency),
    pendingBalance: formatCurrency(pendingBalance, business.currency),
    overdueCount: String(overdueCount),
    overdueAmount: formatCurrency(overdueAmount, business.currency),
    monthTotalDelta: delta(monthTotal, prevMonthTotal),
    monthCollectedDelta: delta(monthCollected, prevMonthCollected),
  }

  return (
    <SalesPageClient
      sales={rows}
      drafts={drafts}
      businessId={business.id}
      initialStatus={ver === 'borradores' ? DRAFTS_KEY : undefined}
      currency={business.currency}
      kpis={kpis}
    />
  )
}
