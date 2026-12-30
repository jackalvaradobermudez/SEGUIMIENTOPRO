import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { ProductPhoto } from '@/components/products/product-photo'
import { coverDays, daysUntil, expiresSoon, formatUnits, needsRestock, type InventoryItem } from '@/lib/inventory'
import { formatCurrency } from '@/lib/utils'

/** Lo que conviene saber sin abrir el producto. */
function notes(item: InventoryItem, today: string) {
  const days = coverDays(item)
  const expires = item.expiry && expiresSoon(item, today) ? daysUntil(item.expiry, today) : null
  return [
    item.soldLast90 > 0 && `${formatUnits(item.soldLast90)} ${item.soldLast90 === 1 ? 'vendida' : 'vendidas'} en 90 días`,
    item.stock > 0 && days != null && `alcanza para ${days} ${days === 1 ? 'día' : 'días'}`,
    item.incoming > 0 && `${formatUnits(item.incoming)} en camino`,
    expires != null && (expires < 0 ? 'vencido' : expires === 0 ? 'vence hoy' : `vence en ${expires} ${expires === 1 ? 'día' : 'días'}`),
  ].filter((note) => note !== false)
}

export function InventoryRow({ item, currency, today }: { item: InventoryItem; currency: string; today: string }) {
  const details = notes(item, today)
  return (
    <li>
      <Link href={`/dashboard/inventory/${item.id}`} prefetch={false} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
        <ProductPhoto src={item.photo} className="size-12 rounded-lg" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm leading-tight font-medium">{item.name}</span>
          <span className="block text-xs text-[var(--text-secondary)]">
            {[item.sku && `SKU ${item.sku}`, formatCurrency(item.price, currency)].filter(Boolean).join(' · ')}
          </span>
          {details.length > 0 && <span className="block text-xs text-[var(--text-secondary)] first-letter:uppercase">{details.join(' · ')}</span>}
        </span>
        <span className="shrink-0 text-right">
          <span className={`block text-lg leading-tight font-bold tabular-nums ${item.stock > 0 ? '' : 'text-orange-700'}`}>{formatUnits(item.stock)}</span>
          <span className={`block text-xs ${needsRestock(item) ? 'font-semibold text-orange-700' : 'text-[var(--text-secondary)]'}`}>
            {needsRestock(item) ? 'Reponer' : item.stock > 0 ? (item.stock === 1 ? 'unidad' : 'unidades') : 'Agotado'}
          </span>
        </span>
        <ChevronRight size={16} className="shrink-0 text-slate-400" aria-hidden />
      </Link>
    </li>
  )
}
