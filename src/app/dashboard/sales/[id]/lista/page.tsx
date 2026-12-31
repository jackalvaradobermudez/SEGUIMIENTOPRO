import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Check } from 'lucide-react'
import { ProductPhoto } from '@/components/products/product-photo'
import { withPhoto } from '@/lib/product-photo'
import { buildReceiptMessage, longDate } from '@/lib/sale-receipt'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { createClient } from '@/lib/supabase/server'
import { buildWhatsAppUrl, formatCurrency } from '@/lib/utils'

export const metadata: Metadata = { title: 'Venta lista — SeguimientoPro' }

const BUTTON = 'flex min-h-14 w-full items-center justify-center rounded-2xl px-4 text-lg font-semibold'

/** El cierre de una venta: cuánto se ganó, el recibo y la siguiente. */
export default async function SaleReadyPage({ params }: PageProps<'/dashboard/sales/[id]/lista'>) {
  const { id } = await params
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: sale } = await supabase
    .from('sales')
    .select('id, client_id, due_date, discount, shipping_cost, total_amount, paid_amount')
    .eq('id', id)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!sale) notFound()

  const [{ data: client }, { data: items }, { data: plan }, { data: profit }] = await Promise.all([
    supabase.from('clients').select('name, phone').eq('id', sale.client_id).maybeSingle(),
    supabase
      .from('sale_items')
      .select('id, description, quantity, unit_price, products(image_url, catalog_products(image_url))')
      .eq('sale_id', sale.id)
      .order('created_at', { ascending: true }),
    supabase.from('sale_installments').select('number, due_date, amount').eq('sale_id', sale.id).order('number', { ascending: true }),
    supabase.from('v_sale_profit').select('profit, is_estimated, missing_cost_items').eq('sale_id', sale.id).maybeSingle(),
  ])

  const money = (amount: number) => formatCurrency(amount, business.currency)
  const clientName = client?.name ?? 'Cliente'
  const installments = plan ?? []
  const pending = Number(sale.total_amount) - Number(sale.paid_amount)
  const photos = (items ?? []).flatMap((item) => (item.products ? [{ id: item.id, src: withPhoto(item.products).image_url }] : []))
  const gain = profit?.profit

  const payment =
    pending <= 0
      ? `${clientName} te pagó ${money(sale.total_amount)}.`
      : installments.length > 1
        ? `${clientName} te paga ${money(sale.total_amount)} en ${installments.length} cuotas. La primera es el ${longDate(installments[0].due_date)}.`
        : `${clientName} te paga ${money(pending)}${sale.due_date ? ` el ${longDate(sale.due_date)}` : ''}.`

  const receipt = buildReceiptMessage({
    clientName,
    businessName: business.name,
    items: items ?? [],
    discount: Number(sale.discount),
    shipping: Number(sale.shipping_cost),
    total: Number(sale.total_amount),
    paid: Number(sale.paid_amount),
    currency: business.currency,
    dueDate: sale.due_date,
    installments,
  })

  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-[480px] flex-col justify-center gap-6 text-center" id="sale-ready">
      <div className="rounded-[2rem] bg-[var(--brand-soft)] px-5 py-8">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-7" strokeWidth={3} aria-hidden />
        </span>
        <h1 className="mt-4 text-3xl font-bold text-[var(--brand-700)]">¡Venta lista!</h1>
        {photos.length > 0 && (
          <div className="mt-5 flex justify-center">
            {photos.slice(0, 4).map((photo) => (
              <ProductPhoto
                key={photo.id}
                src={photo.src}
                className="-ml-4 size-20 rounded-2xl border-4 border-[var(--brand-soft)] object-cover first:ml-0"
                iconSize={24}
              />
            ))}
          </div>
        )}
        {gain != null && gain > 0 && (
          <p className="mt-5">
            <span className="block text-base">{pending <= 0 ? 'Ganaste' : 'Vas a ganar'}</span>
            <span className="block text-4xl font-bold tabular-nums tracking-tight text-[var(--brand-600)]">{money(gain)}</span>
            {profit?.is_estimated && <span className="text-sm text-[var(--text-secondary)]">aproximado</span>}
          </p>
        )}
        <p className="mt-4 text-base">{payment}</p>
        {profit && gain == null && (
          <Link href={`/dashboard/sales/${sale.id}#sale-profit`} className="mt-3 inline-block text-[15px] text-primary underline">
            Escribe cuánto te costó y te digo cuánto ganaste
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <a
          href={buildWhatsAppUrl(client?.phone ?? '', receipt)}
          target="_blank"
          rel="noopener noreferrer"
          id="send-receipt"
          className={`${BUTTON} bg-primary text-primary-foreground hover:bg-[var(--brand-600)]`}
        >
          Enviar recibo por WhatsApp
        </a>
        <Link href="/dashboard/sales/new" id="another-sale" className={`${BUTTON} border border-[var(--border-strong)] bg-white`}>
          Hacer otra venta
        </Link>
        <Link href={`/dashboard/sales/${sale.id}`} className="flex min-h-11 items-center justify-center text-[15px] font-semibold text-primary">
          Ver la venta
        </Link>
      </div>
    </div>
  )
}
