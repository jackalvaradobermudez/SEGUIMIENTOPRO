import Link from 'next/link'
import { formatUnits, reasonLabel } from '@/lib/inventory'
import type { StockEvent } from '@/lib/supabase/get-inventory'
import { formatDate } from '@/lib/utils'

const DOCUMENT = {
  venta: { href: '/dashboard/sales', label: 'Venta' },
  pedido: { href: '/dashboard/orders', label: 'Pedido' },
}

/** Entradas y salidas de existencias. Con `names` dice de qué producto es cada una. */
export function StockHistory({ events, names }: { events: StockEvent[]; names?: Map<string, string> }) {
  if (events.length === 0) return <p className="text-sm text-[var(--text-secondary)]">Aún no hay movimientos.</p>
  return (
    <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-white px-4" id="stock-history">
      {events.map((event) => {
        const document = event.source === 'movimiento' ? null : DOCUMENT[event.source]
        return (
          <li key={event.id} className="flex items-center gap-4 py-3 text-sm">
            <div className="min-w-0 flex-1">
              {names && (
                <Link href={`/dashboard/inventory/${event.productId}`} prefetch={false} className="block leading-tight font-medium hover:underline">
                  {names.get(event.productId) ?? 'Producto eliminado o sin control de existencias'}
                </Link>
              )}
              <p className={names ? 'text-xs text-[var(--text-secondary)]' : 'leading-tight'}>
                {document ? (
                  <Link href={`${document.href}/${event.documentId}`} prefetch={false} className="text-primary underline">
                    {document.label} {event.documentNumber}
                  </Link>
                ) : (
                  reasonLabel(event.reason)
                )}
                {event.notes && ` · ${event.notes}`}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className={`font-bold tabular-nums ${event.change > 0 ? 'text-emerald-700' : 'text-orange-700'}`}>
                {event.change > 0 ? '+' : '−'}
                {formatUnits(Math.abs(event.change))}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">{formatDate(event.day)}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
