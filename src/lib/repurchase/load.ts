import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { shiftISO } from '@/lib/reminders/collection-days'
import { contactBlock, WEEK_DAYS, type Block, type PastContact } from '@/lib/reminders/plan'
import { fetchAll } from '@/lib/supabase/fetch-all'
import { actionDateISO, todayISO } from '@/lib/time'
import { MAX_REPURCHASE_DAYS } from './duration'
import { planRepurchases, STALE_DAYS, type RepurchaseItem } from './plan'

type Supabase = SupabaseClient<Database>
type Client = Pick<Database['public']['Tables']['clients']['Row'], 'id' | 'name' | 'phone' | 'consent_token'>

export type DueItem = RepurchaseItem & {
  /** Unidades disponibles, o null si el producto no controla existencias. */
  stock: number | null
}
export type DueRepurchase = {
  client: Client
  items: DueItem[]
  /** null: la clienta todavía no ha decidido. */
  consent: boolean | null
  block: Block | null
  overdue: number
}
export type UpcomingRepurchase = { client: Client; items: RepurchaseItem[] }

/** Los mensajes de recompra también cuentan para el máximo de un contacto al día. */
export async function loadRepurchaseContacts(
  supabase: Supabase,
  clientIds: string[],
  business: { timezone: string },
): Promise<PastContact[]> {
  const { data, error } = await supabase
    .from('repurchase_followups')
    .select('client_id, created_at')
    .in('client_id', clientIds)
    .eq('action', 'sent')
    .gte('created_at', shiftISO(todayISO(business.timezone), -WEEK_DAYS - 1))
  if (error) throw new Error(error.message)
  return data.map((f) => ({
    clientId: f.client_id,
    saleId: '',
    date: actionDateISO(f.created_at, business.timezone),
    type: 'whatsapp',
    promisedDate: null,
  }))
}

export async function loadRepurchases(
  supabase: Supabase,
  business: { id: string; timezone: string },
  options: { clientId?: string } = {},
): Promise<{ due: DueRepurchase[]; upcoming: UpcomingRepurchase[] }> {
  const today = todayISO(business.timezone)

  const [purchases, products, followups] = await Promise.all([
    fetchAll((from, to) => {
      let query = supabase
        .from('v_client_purchases')
        .select('client_id, product_id, sale_date, quantity')
        .eq('business_id', business.id)
        .gte('sale_date', shiftISO(today, -MAX_REPURCHASE_DAYS - STALE_DAYS))
      if (options.clientId) query = query.eq('client_id', options.clientId)
      return query.order('sale_date').order('client_id').order('product_id').range(from, to)
    }),
    fetchAll((from, to) =>
      supabase
        .from('products')
        .select('id, name, category, repurchase_days, track_stock, stock')
        .eq('business_id', business.id)
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('id')
        .range(from, to),
    ),
    fetchAll((from, to) => {
      let query = supabase
        .from('repurchase_followups')
        .select('client_id, action, keys, hidden_until')
        .eq('business_id', business.id)
      if (options.clientId) query = query.eq('client_id', options.clientId)
      return query.order('id').range(from, to)
    }),
  ])
  if (!purchases || !products || !followups) throw new Error('No se pudieron leer las compras')

  const plan = planRepurchases({
    purchases: purchases.map((p) => ({
      clientId: p.client_id!,
      productId: p.product_id!,
      date: p.sale_date!,
      quantity: Number(p.quantity),
    })),
    products: products.map((p) => ({ id: p.id, name: p.name, category: p.category, repurchaseDays: p.repurchase_days })),
    followups: followups.map((f) => ({ clientId: f.client_id, action: f.action, keys: f.keys, hiddenUntil: f.hidden_until })),
    today,
  })

  const dueIds = plan.due.map((r) => r.clientId)
  const clientIds = [...new Set([...dueIds, ...plan.upcoming.map((r) => r.clientId)])]
  if (clientIds.length === 0) return { due: [], upcoming: [] }

  const [clients, consents, actions, messages, receivables] = await Promise.all([
    supabase.from('clients').select('id, name, phone, consent_token').in('id', clientIds).is('deleted_at', null),
    supabase.from('v_product_consents').select('client_id, granted').in('client_id', dueIds).eq('channel', 'whatsapp'),
    supabase
      .from('collection_actions')
      .select('client_id, sale_id, action_date, action_type, promised_date')
      .in('client_id', dueIds)
      .gte('action_date', shiftISO(today, -WEEK_DAYS - 1)),
    loadRepurchaseContacts(supabase, dueIds, business),
    supabase.from('v_receivables').select('client_id, balance').in('client_id', dueIds).lt('due_date', today),
  ])
  // Sin alguno de estos datos no se puede saber si está permitido escribir.
  const failed = clients.error ?? consents.error ?? actions.error ?? receivables.error
  if (failed) throw new Error(failed.message)

  const clientById = new Map(clients.data!.map((c) => [c.id, c]))
  const consentById = new Map(consents.data!.map((c) => [c.client_id, c.granted]))
  const stockById = new Map(products.map((p) => [p.id, p.track_stock ? Math.max(Number(p.stock ?? 0), 0) : null]))
  const contacts: PastContact[] = [
    ...messages,
    ...actions.data!.map((a) => ({
      clientId: a.client_id,
      saleId: a.sale_id,
      date: actionDateISO(a.action_date, business.timezone),
      type: a.action_type,
      promisedDate: a.promised_date,
    })),
  ]

  return {
    due: plan.due.flatMap(({ clientId, items }) => {
      const client = clientById.get(clientId)
      if (!client) return []
      return [
        {
          client,
          items: items.map((i) => ({ ...i, stock: stockById.get(i.productId) ?? null })),
          consent: consentById.get(clientId) ?? null,
          block: contactBlock(contacts.filter((c) => c.clientId === clientId), 'whatsapp', today),
          overdue: receivables.data!.reduce((sum, r) => (r.client_id === clientId ? sum + (r.balance ?? 0) : sum), 0),
        },
      ]
    }),
    upcoming: plan.upcoming.flatMap(({ clientId, items }) => {
      const client = clientById.get(clientId)
      return client ? [{ client, items }] : []
    }),
  }
}
