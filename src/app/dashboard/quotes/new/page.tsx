import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getSaleFormOptions } from '@/lib/supabase/sale-form-options'
import { CartNotice } from '@/components/catalog/cart-notice'
import { formatCartLines, matchCartLines, parseCartLines } from '@/lib/catalog-cart'
import { QuoteForm } from '@/components/forms/quote-form'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { QUOTE_VALID_DAYS } from '@/lib/quotes'
import { addDaysISO, todayISO } from '@/lib/time'

export const metadata: Metadata = { title: 'Nueva cotización — SeguimientoPro' }

export default async function NewQuotePage({ searchParams }: PageProps<'/dashboard/quotes/new'>) {
  const lines = parseCartLines((await searchParams).items)
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const options = await getSaleFormOptions(supabase, business.id)
  const { found, missing } = matchCartLines(lines, options.products)
  const today = todayISO(business.timezone)

  return (
    <QuoteShell
      title="Nueva cotización"
      subtitle="Cotizar no descuenta existencias"
      back={{ href: '/dashboard/quotes', label: 'Cotizaciones' }}
    >
      <CartNotice found={found.length} missing={missing} />
      <QuoteForm
        {...options}
        quoteId={null}
        businessId={business.id}
        cart={found.length > 0 ? formatCartLines(lines) : undefined}
        today={today}
        currency={business.currency}
        defaultValues={{
          client_id: '',
          valid_until: addDaysISO(today, QUOTE_VALID_DAYS),
          discount: 0,
          shipping_cost: 0,
          notes: '',
          items:
            found.length > 0
              ? found.map(({ product, quantity }) => ({
                  product_id: product.id,
                  description: product.name,
                  quantity,
                  unit_price: product.default_price,
                }))
              : [{ description: '', quantity: 1, unit_price: 0 }],
        }}
      />
    </QuoteShell>
  )
}
