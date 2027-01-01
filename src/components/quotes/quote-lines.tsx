import { formatCurrency } from '@/lib/utils'
import type { Quote } from '@/lib/supabase/get-quote'

/** Productos y total: la parte de la cotización que el cliente sí puede ver. */
export function QuoteLines({ quote, currency }: { quote: Pick<Quote, 'items' | 'discount' | 'shipping' | 'total'>; currency: string }) {
  const money = (value: number) => formatCurrency(value, currency)
  return (
    <div className="flex flex-col gap-3 text-[15px]">
      <ul className="flex flex-col gap-3">
        {quote.items.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-4">
            <span className="min-w-0">
              <span className="block font-medium break-words">{item.description}</span>
              <span className="text-[var(--text-secondary)] tabular-nums">
                {item.quantity} × {money(item.unit_price)}
              </span>
            </span>
            <span className="font-medium tabular-nums">{money(item.quantity * item.unit_price)}</span>
          </li>
        ))}
      </ul>
      {quote.discount > 0 && <SummaryRow label="Descuento" value={`−${money(quote.discount)}`} />}
      {quote.shipping > 0 && <SummaryRow label="Envío" value={money(quote.shipping)} />}
      <div className="flex justify-between border-t border-[var(--border)] pt-3 text-base font-bold">
        <span>Total</span>
        <span className="tabular-nums">{money(quote.total)}</span>
      </div>
    </div>
  )
}

export function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-[var(--text-secondary)]">{label}</span>
      <span className="text-right font-semibold tabular-nums">{value}</span>
    </div>
  )
}
