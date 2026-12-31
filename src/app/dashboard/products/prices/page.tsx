import type { Metadata } from 'next'
import { PriceChanges } from '@/components/products/price-changes'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Precios nuevos — SeguimientoPro' }

export default async function NewPricesPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const { data, error } = await supabase.from('v_catalog_changes').select('*').eq('business_id', business.id).order('name')

  return (
    <QuoteShell
      title="Precios nuevos"
      subtitle="La compañía cambió su lista. Tú decides qué precios usas"
      back={{ href: '/dashboard/products', label: 'Precios y costos' }}
    >
      {error ? (
        <p>No se pudieron leer los precios. Recarga la página.</p>
      ) : (
        <PriceChanges
          currency={business.currency}
          changes={data.map((row) => ({
            id: row.product_id!,
            name: row.name ?? '—',
            photo: row.image_url,
            price: Number(row.price),
            newPrice: Number(row.new_price),
            // El precio propio no era el de la lista: lo había puesto el negocio.
            hasOwnPrice: row.old_catalog_price != null && Number(row.price) !== Number(row.old_catalog_price),
            points: row.points == null ? null : Number(row.points),
            newPoints: row.new_points == null ? null : Number(row.new_points),
          }))}
        />
      )}
    </QuoteShell>
  )
}
