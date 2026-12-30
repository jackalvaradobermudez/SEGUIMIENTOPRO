import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import CatalogClient from './catalog-client'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Catálogo — SeguimientoPro' }

export type CatalogProductRow = {
  id: string
  name: string
  sku: string | null
  category: string | null
  default_price: number
  image_url: string | null
  points: number | null
}

export default async function CatalogPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const [{ data: catalog }, { data: products }] = await Promise.all([
    supabase
      .from('catalog_products')
      .select('id, name, sku, category, default_price, image_url, points')
      .order('category', { ascending: true })
      .order('name', { ascending: true }),
    supabase.from('products').select('sku, catalog_product_id').eq('business_id', business.id).is('deleted_at', null),
  ])

  const ownedIds = new Set((products ?? []).map((p) => p.catalog_product_id))
  const ownedSkus = new Set((products ?? []).map((p) => p.sku).filter(Boolean))
  const owned = (catalog ?? []).filter((c) => ownedIds.has(c.id) || (c.sku && ownedSkus.has(c.sku))).map((c) => c.id)

  return <CatalogClient catalog={(catalog ?? []) as CatalogProductRow[]} owned={owned} currency={business.currency} />
}
