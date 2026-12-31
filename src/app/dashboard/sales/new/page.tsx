import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getSaleFormOptions } from '@/lib/supabase/sale-form-options'
import { CartNotice } from '@/components/catalog/cart-notice'
import { REPURCHASE_CART, formatCartLines, matchCartLines, parseCartLines } from '@/lib/catalog-cart'
import { SaleBagForm } from '@/components/sales/bag/sale-bag-form'
import { lastPurchases } from '@/lib/sale-bag'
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

  const [{ clients, products }, { data: activity }, { data: purchases }] = await Promise.all([
    getSaleFormOptions(supabase, business.id),
    supabase.from('v_product_activity').select('product_id, sold_90').eq('business_id', business.id).gt('sold_90', 0),
    supabase
      .from('v_client_purchases')
      .select('client_id, product_id, sale_date')
      .eq('business_id', business.id)
      .order('sale_date', { ascending: false })
      .limit(1000),
  ])
  const draftId = z.uuid().safeParse(borrador).data
  const { data: draftRow } = draftId
    ? await supabase.from('sale_drafts').select('data').eq('id', draftId).eq('business_id', business.id).maybeSingle()
    : { data: null }
  // Ya se registró o se eliminó, quizá desde otro equipo.
  if (borrador && !isDraft(draftRow?.data)) redirect('/dashboard/sales?ver=borradores')
  const openedDraft = isDraft(draftRow?.data) ? (draftRow.data as Draft<SaleFormData>) : undefined

  const { found, missing } = matchCartLines(lines, products)

  return (
    <div className="dashboard-page">
      <BackNav href="/dashboard/sales" label="Ventas" />
      <h1 className="sr-only">Nueva venta</h1>
      {!isRepurchase && <CartNotice found={found.length} missing={missing} />}
      <SaleBagForm
        key={openedDraft?.id ?? 'nueva'}
        openedDraft={openedDraft}
        clients={clients}
        products={products}
        sold={Object.fromEntries((activity ?? []).map((row) => [row.product_id, Number(row.sold_90)]))}
        lastPurchases={lastPurchases(purchases ?? [])}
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
  )
}
