import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'

// Tablas que pertenecen al negocio (tienen business_id).
const BUSINESS_TABLES = [
  'clients',
  'products',
  'sales',
  'payments',
  'collection_actions',
  'reminders',
  'goals',
  'whatsapp_templates',
  'inventory_movements',
  'documents',
  'payment_transactions',
] as const

export async function GET() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const data: Record<string, unknown> = {
    business,
    exported_at: new Date().toISOString(),
  }

  for (const table of BUSINESS_TABLES) {
    const { data: rows } = await supabase
      .from(table)
      .select('*')
      .eq('business_id', business.id)
    data[table] = rows ?? []
  }

  // sale_items no tiene business_id: se trae a través de las ventas del negocio.
  const saleIds = ((data.sales as Array<{ id: string }>) ?? []).map((s) => s.id)
  if (saleIds.length > 0) {
    const { data: items } = await supabase.from('sale_items').select('*').in('sale_id', saleIds)
    data.sale_items = items ?? []
  } else {
    data.sale_items = []
  }

  const json = JSON.stringify(data, null, 2)
  const date = new Date().toISOString().split('T')[0]

  return new NextResponse(json, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="seguimientopro-datos-${date}.json"`,
    },
  })
}
