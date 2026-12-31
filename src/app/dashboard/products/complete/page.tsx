import type { Metadata } from 'next'
import { CostEstimator } from '@/components/products/cost-estimator'
import { MissingPoints } from '@/components/products/missing-points'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { withPhoto } from '@/lib/product-photo'
import { canEstimateCost } from '@/lib/profit'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getCareer } from '@/lib/supabase/get-career'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/time'

export const metadata: Metadata = { title: 'Completar datos — SeguimientoPro' }

export default async function CompleteProductsPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const [{ data, error }, career] = await Promise.all([
    supabase
      .from('products')
      .select('id, name, default_price, cost_price, cost_is_estimated, points, track_stock, stock, image_url, catalog_products(image_url)')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    getCareer(supabase, business.id, todayISO(business.timezone)),
  ])

  const products = (data ?? []).map(withPhoto)
  const stockOf = (p: (typeof products)[number]) => (p.track_stock ? Number(p.stock ?? 0) : 0)
  const missing = products.filter(canEstimateCost)
  const estimated = products.filter((p) => p.cost_price && p.cost_is_estimated)

  return (
    <QuoteShell
      title="Completar datos"
      subtitle="Con el costo y los puntos de cada producto, tu ganancia y tu meta salen completas"
      back={{ href: '/dashboard/products', label: 'Precios y costos', confirmLeave: true }}
    >
      {error ? (
        <p>No se pudieron leer tus productos. Recarga la página.</p>
      ) : (
        <div className="flex max-w-3xl flex-col gap-6">
          <CostEstimator
            missing={missing.length}
            estimated={estimated.length}
            withoutDiscount={products.filter((p) => !Number(p.cost_price) && !canEstimateCost(p)).length}
            example={[...missing, ...estimated][0] ?? null}
            percents={career?.tiers.map((t) => t.percent) ?? []}
            lastPercent={Number(career?.orders.find((o) => Number(o.discount_percent) > 0)?.discount_percent) || null}
            currency={business.currency}
          />
          <MissingPoints
            // Primero lo que tiene para vender.
            products={products
              .filter((p) => p.points == null)
              .map((p) => ({ id: p.id, name: p.name, image_url: p.image_url, stock: stockOf(p) }))
              .sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0))}
          />
        </div>
      )}
    </QuoteShell>
  )
}
