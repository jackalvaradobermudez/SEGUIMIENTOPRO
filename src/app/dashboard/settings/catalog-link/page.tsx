import type { Metadata } from 'next'
import { CatalogLinkForm } from '@/components/catalog/catalog-link-form'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Compartir catálogo — SeguimientoPro' }

export default async function CatalogLinkPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const [{ data: link, error }, { count }, { count: withoutPhoto }] = await Promise.all([
    supabase.from('public_catalogs').select('slug, is_active, whatsapp').eq('business_id', business.id).maybeSingle(),
    supabase.from('v_public_catalog_products').select('id', { count: 'exact', head: true }).eq('business_id', business.id),
    supabase
      .from('v_public_catalog_products')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', business.id)
      .is('image_url', null),
  ])

  return (
    <QuoteShell
      title="Compartir catálogo"
      subtitle="Un enlace con lo que tienes disponible, para enviar por WhatsApp"
      back={{ href: '/dashboard/catalog', label: 'Catálogo' }}
    >
      {error ? (
        <p>No se pudo leer tu enlace. Recarga la página.</p>
      ) : (
        <CatalogLinkForm businessName={business.name} link={link} available={count ?? 0} withoutPhoto={withoutPhoto ?? 0} />
      )}
    </QuoteShell>
  )
}
