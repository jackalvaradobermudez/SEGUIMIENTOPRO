import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { todayISO } from '@/lib/time'

// Tablas del negocio y la columna que ordena sus filas.
const BUSINESS_TABLES = {
  clients: 'id',
  client_groups: 'id',
  contact_consents: 'id',
  contact_reminders: 'id',
  products: 'id',
  product_barcodes: 'code',
  inventory_movements: 'id',
  sales: 'id',
  sale_drafts: 'id',
  payments: 'id',
  collection_actions: 'id',
  quotes: 'id',
  supplier_orders: 'id',
  reminders: 'id',
  repurchase_followups: 'id',
  goals: 'id',
  program_periods: 'id',
  point_adjustments: 'id',
  rank_history: 'id',
  public_catalogs: 'business_id',
  whatsapp_templates: 'id',
  documents: 'id',
  email_log: 'id',
  payment_transactions: 'id',
  audit_log: 'id',
} as const

// Tablas sin business_id: se filtran por la venta, cotización o pedido al que pertenecen.
const CHILD_TABLES = {
  sale_items: 'sales',
  sale_installments: 'sales',
  quote_items: 'quotes',
  supplier_order_items: 'supplier_orders',
} as const

type Row = Record<string, unknown>

export async function GET() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const own = (Object.keys(BUSINESS_TABLES) as (keyof typeof BUSINESS_TABLES)[]).map(async (table) => {
    const rows = await fetchAll<Row>((from, to) =>
      supabase.from(table).select('*').eq('business_id', business.id).order(BUSINESS_TABLES[table]).range(from, to),
    )
    return [table, rows] as const
  })
  const children = (Object.keys(CHILD_TABLES) as (keyof typeof CHILD_TABLES)[]).map(async (table) => {
    const rows = await fetchAll<Row>((from, to) =>
      supabase
        .from(table as string as 'sale_items')
        .select(`*, parent:${CHILD_TABLES[table]}!inner(business_id)` as '*')
        .eq('parent.business_id' as 'id', business.id)
        .order('id')
        .range(from, to),
    )
    return [table, rows?.map((row) => ({ ...row, parent: undefined })) ?? null] as const
  })
  const tables = await Promise.all([...own, ...children])

  const failed = tables.filter(([, rows]) => !rows).map(([table]) => table)
  if (failed.length > 0) {
    console.error('Copia de datos incompleta:', failed.join(', '))
    return new NextResponse('No se pudo preparar la copia completa de tus datos. Vuelve atrás e intenta de nuevo.', {
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }

  const data = { business, exported_at: new Date().toISOString(), ...Object.fromEntries(tables) }
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="seguimientopro-datos-${todayISO(business.timezone)}.json"`,
    },
  })
}
