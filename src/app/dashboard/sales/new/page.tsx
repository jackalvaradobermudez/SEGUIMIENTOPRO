import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getSaleFormOptions } from '@/lib/supabase/sale-form-options'
import { CartNotice } from '@/components/catalog/cart-notice'
import { REPURCHASE_CART, formatCartLines, matchCartLines, parseCartLines } from '@/lib/catalog-cart'
import { SaleForm } from '@/components/forms/sale-form'
import { todayISO } from '@/lib/time'
import { isDraft, type Draft } from '@/lib/form-draft'
import type { SaleFormData } from '@/lib/validations/sale'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { Metadata } from 'next'
import { BackNav } from '@/components/layout/back-nav'

export const metadata: Metadata = {
  title: 'Nueva venta — SeguimientoPro',
}

export default async function NewSalePage({ searchParams }: PageProps<'/dashboard/sales/new'>) {
  const { items, client_id: clientId, borrador, from } = await searchParams
  const isRepurchase = from === 'recompra'
  const lines = parseCartLines(items)
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { clients, products } = await getSaleFormOptions(supabase, business.id)
  const draftId = z.uuid().safeParse(borrador).data
  const { data: draftRow } = draftId
    ? await supabase.from('sale_drafts').select('data').eq('id', draftId).eq('business_id', business.id).maybeSingle()
    : { data: null }
  // Ya se registró o se eliminó, quizá desde otro equipo.
  if (borrador && !isDraft(draftRow?.data)) redirect('/dashboard/sales?ver=borradores')
  const openedDraft = isDraft(draftRow?.data) ? (draftRow.data as Draft<SaleFormData>) : undefined

  const { found, missing } = matchCartLines(lines, products)

  return (
    <div className="dashboard-page animate-fade-in">
      <BackNav href="/dashboard/sales" label="Ventas" />
      <div className="page-header">
        <div>
          <h1 className="page-title">Nueva venta</h1>
          <p className="page-subtitle">Registra una venta de contado o a crédito</p>
        </div>
      </div>

      <div className="max-w-4xl">
        {!isRepurchase && <CartNotice found={found.length} missing={missing} />}
        <SaleForm
          key={openedDraft?.id ?? 'nueva'}
          openedDraft={openedDraft}
          clients={clients}
          products={products}
          initialClient={clients.find((client) => client.id === clientId)}
          currency={business.currency}
          today={todayISO(business.timezone)}
          businessId={business.id}
          cart={found.length > 0 ? `${isRepurchase ? REPURCHASE_CART : ''}${formatCartLines(lines)}` : undefined}
          initialItems={found.map(({ product, quantity }) => ({
            product_id: product.id,
            description: product.name,
            quantity,
            unit_price: product.default_price,
          }))}
        />
      </div>
    </div>
  )
}
