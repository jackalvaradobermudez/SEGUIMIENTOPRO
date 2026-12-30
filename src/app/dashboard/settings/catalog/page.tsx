import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PriceListImporter } from '@/components/catalog/price-list-importer'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { isPlatformAdmin } from '@/lib/supabase/is-platform-admin'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'

export const metadata: Metadata = { title: 'Lista de precios — SeguimientoPro' }

export default async function CatalogListPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  if (!(await isPlatformAdmin(supabase))) notFound()

  const [{ data: catalog, error }, { data: last }] = await Promise.all([
    supabase.from('catalog_products').select('id, sku, name, category, default_price, points, is_current').order('name'),
    supabase.from('catalog_lists').select('applied_at').order('applied_at', { ascending: false }).limit(1).maybeSingle(),
  ])

  return (
    <QuoteShell
      title="Lista de precios"
      subtitle={
        last ? `Última lista aplicada: ${formatDate(last.applied_at)}` : 'Actualiza el catálogo de todos los negocios con los PDF de la compañía'
      }
      back={{ href: '/dashboard/catalog', label: 'Catálogo' }}
    >
      {error ? (
        <p>No se pudo leer el catálogo. Recarga la página.</p>
      ) : (
        <PriceListImporter key={last?.applied_at} catalog={catalog} currency={business.currency} />
      )}
    </QuoteShell>
  )
}
