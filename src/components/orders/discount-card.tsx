import { SummaryRow } from '@/components/quotes/quote-lines'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { discountProgress, type DiscountTier } from '@/lib/monthly'
import { formatCurrency } from '@/lib/utils'

/** Descuento que alcanza el pedido junto con los demás del mes, y cuánto falta para el siguiente. */
export function DiscountCard({
  tiers,
  orderAmount,
  otherAmount,
  discount,
  currency,
  onApply,
}: {
  tiers: DiscountTier[]
  orderAmount: number
  otherAmount: number
  discount: number
  currency: string
  onApply: (percent: number) => void
}) {
  const money = (value: number) => formatCurrency(value, currency)
  const { reached, next, missing, cheaperTotal } = discountProgress(tiers, orderAmount + otherAmount)

  return (
    <QuoteCard title="Tu descuento del mes" id="discount-card">
      {otherAmount > 0 && (
        <>
          <SummaryRow label="Otros pedidos del mes" value={money(otherAmount)} />
          <SummaryRow label="Con este pedido" value={money(orderAmount + otherAmount)} />
        </>
      )}
      <p className="font-medium">
        {reached && `Alcanzas el ${reached.percent} %. `}
        {next && `Te faltan ${money(missing)} para el ${next.percent} %.`}
      </p>
      {/* Los pedidos anteriores ya se pagaron: la comparación solo vale si este es el único. */}
      {next && cheaperTotal != null && otherAmount === 0 && (
        <p className="rounded-xl bg-[var(--warning-soft)] p-3">
          Completar el {next.percent} % te costaría {money(cheaperTotal)} en total: no pagas más y recibes más producto.
        </p>
      )}
      {reached && discount !== reached.percent && orderAmount > 0 && (
        <Button type="button" variant="outline" size="sm" className="self-start" id="apply-discount" onClick={() => onApply(reached.percent)}>
          Usar {reached.percent} % en este pedido
        </Button>
      )}
      <p className="text-xs text-[var(--text-secondary)]">
        Se calcula con el precio de catálogo, IVA incluido. Algunos paquetes y promociones no suman; confirma el descuento con tu compañía.
      </p>
    </QuoteCard>
  )
}
