import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Pencil } from 'lucide-react'
import { MinimumForm } from '@/components/inventory/minimum-form'
import { StockForm } from '@/components/inventory/stock-form'
import { StockHistory } from '@/components/inventory/stock-history'
import { ProductPhoto } from '@/components/products/product-photo'
import { QuoteCard, QuoteShell } from '@/components/quotes/quote-shell'
import { coverDays, formatUnits, needsRestock } from '@/lib/inventory'
import { marginPercent } from '@/lib/profit'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getInventory, getStockHistory } from '@/lib/supabase/get-inventory'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatDate } from '@/lib/utils'

export const metadata: Metadata = { title: 'Producto en inventario — SeguimientoPro' }

const HISTORY = 100
const UUID = /^[0-9a-f-]{36}$/i

export default async function InventoryProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const [items, history] = await Promise.all([
    getInventory(supabase, business.id, id),
    getStockHistory(supabase, business.id, HISTORY, id),
  ])
  if (!items || !history) throw new Error('No se pudo leer el producto')
  const item = items[0]
  if (!item) notFound()

  const money = (amount: number) => formatCurrency(amount, business.currency)
  const days = coverDays(item)
  const stock = Math.max(item.stock, 0)
  const movement: [string, string][] = [
    ['Vendidas en 30 días', formatUnits(item.soldLast30)],
    ['Vendidas en 90 días', formatUnits(item.soldLast90)],
    ['Última venta', item.lastSale ? formatDate(item.lastSale) : 'Sin ventas registradas'],
    ['Alcanza para', days == null ? 'Se sabrá cuando se venda' : days === 1 ? '1 día' : `${days} días, al ritmo reciente`],
    ['En camino', item.incoming > 0 ? `${formatUnits(item.incoming)} en pedidos pendientes` : 'Nada pendiente'],
    ...(item.expiry ? [['Vence', formatDate(item.expiry)] as [string, string]] : []),
  ]
  const value: [string, string][] = [
    ['Precio de venta', money(item.price)],
    ['Costo', item.cost ? money(item.cost) : 'Sin registrar'],
    ...(item.cost ? [['Ganancia por unidad', `${money(item.price - item.cost)} (${marginPercent(item.price, item.cost)} %)`] as [string, string]] : []),
    ['Lo que tienes, a precio de venta', money(stock * item.price)],
    ...(item.cost ? [['Lo que tienes, a costo', money(stock * item.cost)] as [string, string]] : []),
  ]

  return (
    <QuoteShell
      title={item.name}
      subtitle={[item.category, item.sku && `SKU ${item.sku}`].filter(Boolean).join(' · ')}
      back={{ href: '/dashboard/inventory', label: 'Inventario' }}
    >
      <div className="grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <QuoteCard id="stock-now">
            <div className="flex items-center gap-5">
              <ProductPhoto src={item.photo} className="size-28 rounded-xl" iconSize={32} />
              <div>
                <p className="text-sm text-[var(--text-secondary)]">Tienes</p>
                <p className="text-4xl leading-tight font-bold tabular-nums">{formatUnits(item.stock)}</p>
                <p className={needsRestock(item) ? 'font-semibold text-orange-700' : 'text-[var(--text-secondary)]'}>
                  {needsRestock(item) ? 'Toca reponer' : item.stock > 0 ? (item.stock === 1 ? 'unidad' : 'unidades') : 'Agotado'}
                </p>
              </div>
            </div>
            <MinimumForm key={item.minimum} productId={item.id} minimum={item.minimum} />
          </QuoteCard>
          <QuoteCard title="Cambiar existencias">
            <StockForm productId={item.id} stock={item.stock} />
          </QuoteCard>
        </div>
        <div className="flex flex-col gap-6">
          <QuoteCard title="Cómo se mueve" id="stock-activity">
            <Facts rows={movement} />
          </QuoteCard>
          <QuoteCard title="Cuánto vale">
            <Facts rows={value} />
            <Link href={`/dashboard/products/${item.id}/edit`} className="inline-flex items-center gap-1.5 self-start text-primary">
              <Pencil size={14} />
              Editar el producto
            </Link>
          </QuoteCard>
        </div>
      </div>
      <section className="mt-8 max-w-5xl" aria-labelledby="history-title">
        <h2 id="history-title" className="section-title mb-1">
          Historial
        </h2>
        <p className="mb-3 text-sm text-[var(--text-secondary)]">
          {history.length === HISTORY ? `Los últimos ${HISTORY}. ` : ''}Movimientos, ventas y pedidos recibidos. Las cantidades que cambiaste al editar el producto no aparecen aquí.
        </p>
        <StockHistory events={history} />
      </section>
    </QuoteShell>
  )
}

function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="divide-y divide-[var(--border)]">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-4 py-2">
          <dt className="text-[var(--text-secondary)]">{name}</dt>
          <dd className="text-right font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
