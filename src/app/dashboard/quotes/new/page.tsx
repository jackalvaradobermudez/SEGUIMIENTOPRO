import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getSaleFormOptions } from '@/lib/supabase/sale-form-options'
import { QuoteForm } from '@/components/forms/quote-form'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { QUOTE_VALID_DAYS } from '@/lib/quotes'
import { addDaysISO, todayISO } from '@/lib/time'

export const metadata: Metadata = { title: 'Nueva cotización — SeguimientoPro' }

export default async function NewQuotePage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const options = await getSaleFormOptions(supabase, business.id)
  const today = todayISO(business.timezone)

  return (
    <QuoteShell
      title="Nueva cotización"
      subtitle="Cotizar no descuenta existencias"
      back={{ href: '/dashboard/quotes', label: 'Cotizaciones' }}
    >
      <QuoteForm
        {...options}
        quoteId={null}
        today={today}
        currency={business.currency}
        defaultValues={{
          client_id: '',
          valid_until: addDaysISO(today, QUOTE_VALID_DAYS),
          discount: 0,
          shipping_cost: 0,
          notes: '',
          items: [{ description: '', quantity: 1, unit_price: 0 }],
        }}
      />
    </QuoteShell>
  )
}
