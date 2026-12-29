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
}

export default async function CatalogPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: catalog } = await supabase
    .from('catalog_products')
    .select('id, name, sku, category, default_price, image_url')
    .order('category', { ascending: true })
    .order('name', { ascending: true })

  return <CatalogClient catalog={(catalog ?? []) as CatalogProductRow[]} currency={business.currency} />
}
