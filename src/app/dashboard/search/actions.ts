'use server'

import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { searchProducts } from '@/lib/product-search'
import { formatCurrency } from '@/lib/utils'

export type GlobalSearchResult = {
  id: string
  type: 'client' | 'sale' | 'product'
  title: string
  subtitle: string
  href: string
}

export async function searchGlobalAction(query: string): Promise<{ results: GlobalSearchResult[] }> {
  const q = query.trim()
  // Quitar caracteres que romperían la sintaxis de .or()/ilike.
  const safe = q.replace(/[\\%_,()]/g, '').trim()
  if (safe.length < 2) return { results: [] }

  const business = await getActiveBusiness()
  const supabase = await createClient()

  const pattern = `%${safe}%`
  const numeric = Number(safe)

  const [{ data: clients }, { data: salesByNumber }, { data: products }] = await Promise.all([
    supabase
      .from('clients')
      .select('id, name, phone, email')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .or(`name.ilike.${pattern},phone.ilike.${pattern},email.ilike.${pattern}`)
      .order('name', { ascending: true })
      .limit(6),
    Number.isInteger(numeric) && numeric > 0
      ? supabase
          .from('sales')
          .select('id, sale_number, client_id')
          .eq('business_id', business.id)
          .is('deleted_at', null)
          .eq('sale_number', numeric)
          .limit(6)
      : Promise.resolve({ data: null, error: null }),
    // Se filtran aquí porque la base de datos no ignora tildes ni entiende sinónimos.
    supabase
      .from('products')
      .select('id, name, sku, category, default_price')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
  ])

  const results: GlobalSearchResult[] = (clients ?? []).map((c) => ({
    id: c.id,
    type: 'client',
    title: c.name,
    subtitle: c.phone ?? c.email ?? 'Cliente',
    href: `/dashboard/clients/${c.id}`,
  }))

  if (salesByNumber && salesByNumber.length > 0) {
    const clientIds = Array.from(new Set(salesByNumber.map((s) => s.client_id)))
    const { data: saleClients } = await supabase
      .from('clients')
      .select('id, name')
      .in('id', clientIds)
    const clientMap = new Map((saleClients ?? []).map((c) => [c.id, c.name]))

    for (const s of salesByNumber) {
      results.push({
        id: s.id,
        type: 'sale',
        title: `Venta #${s.sale_number}`,
        subtitle: clientMap.get(s.client_id) ?? 'Venta',
        href: `/dashboard/sales/${s.id}`,
      })
    }
  }

  for (const product of searchProducts(products ?? [], safe).slice(0, 6)) {
    results.push({
      id: product.id,
      type: 'product',
      title: product.name,
      subtitle: formatCurrency(product.default_price, business.currency),
      href: `/dashboard/products/${product.id}/edit`,
    })
  }

  return { results }
}
