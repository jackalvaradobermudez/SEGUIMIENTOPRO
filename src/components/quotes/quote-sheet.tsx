'use client'

import { useState } from 'react'
import { useWatch, type UseFormReturn } from 'react-hook-form'
import { BagItems } from '@/components/sales/bag/bag-sheet'
import { Amount, Chips, DatePicker, PercentChips, Row, reveal } from '@/components/sales/bag/fields'
import { BigButton, Chip, SheetBody } from '@/components/sales/bag/parts'
import { daysUntil } from '@/lib/inventory'
import type { ProductOption } from '@/lib/product-option'
import type { BagItem } from '@/lib/sale-bag'
import { longDate } from '@/lib/sale-receipt'
import { addDaysISO } from '@/lib/time'
import { cn, formatCurrency } from '@/lib/utils'
import type { QuoteFormData } from '@/lib/validations/quote'

const VALID_DAYS = [7, 15, 30]
const EXTRAS = ['discount', 'shipping', 'notes'] as const
type Extra = (typeof EXTRAS)[number]

/** Lo elegido, hasta cuándo valen los precios y lo opcional a un toque. */
export function QuoteSheet({
  form,
  products,
  clientName,
  currency,
  today,
  subtotal,
  discount,
  percent,
  groupPercent,
  total,
  saving,
  onItems,
  onQuantity,
  onPercent,
  onDiscountAmount,
  onSubmit,
}: {
  form: UseFormReturn<QuoteFormData>
  products: ProductOption[]
  clientName: string
  currency: string
  today: string
  subtotal: number
  /** Lo que se descuenta, ya calculado. */
  discount: number
  percent?: number
  groupPercent: number
  total: number
  saving: boolean
  onItems: (items: BagItem[]) => void
  onQuantity: (index: number, change: number) => void
  onPercent: (percent: number | undefined) => void
  onDiscountAmount: (amount: number) => void
  onSubmit: () => void
}) {
  const quote = useWatch({ control: form.control }) as QuoteFormData
  const [extra, setExtra] = useState<Extra | null>(null)
  const [pickingDate, setPickingDate] = useState(false)
  const shipping = Number(quote.shipping_cost) || 0
  const days = daysUntil(quote.valid_until, today)
  const money = (amount: number) => formatCurrency(amount, currency)

  const extras: Record<Extra, { label: string; isSet: boolean }> = {
    discount: { label: discount > 0 ? `Descuento: ${percent ? `${percent} %` : money(discount)}` : 'Descuento', isSet: discount > 0 },
    shipping: { label: shipping > 0 ? `Envío: ${money(shipping)}` : 'Envío', isSet: shipping > 0 },
    notes: { label: quote.notes ? 'Nota agregada' : 'Nota', isSet: Boolean(quote.notes) },
  }

  return (
    <SheetBody
      title={`Para ${clientName}`}
      footer={
        <BigButton onClick={onSubmit} disabled={saving} id="quote-form-submit">
          {saving ? 'Guardando…' : `Guardar cotización de ${money(total)}`}
        </BigButton>
      }
    >
      <BagItems
        items={quote.items}
        products={products}
        currency={currency}
        onQuantity={onQuantity}
        onPrice={(index, price) => onItems(quote.items.map((item, i) => (i === index ? { ...item, unit_price: price } : item)))}
      />

      {(discount > 0 || shipping > 0) && (
        <div className="flex flex-col gap-1 pt-3">
          <Row label="Productos">{money(subtotal)}</Row>
          {discount > 0 && <Row label={percent ? `Descuento (${percent} %)` : 'Descuento'}>-{money(discount)}</Row>}
          {shipping > 0 && <Row label="Envío">{money(shipping)}</Row>}
        </div>
      )}

      <h3 className="pb-2 pt-5 font-semibold">¿Hasta cuándo valen estos precios?</h3>
      <Chips label="Vigencia">
        {VALID_DAYS.map((n) => (
          <Chip
            key={n}
            pressed={days === n}
            onClick={() => {
              setPickingDate(false)
              form.setValue('valid_until', addDaysISO(today, n))
            }}
          >
            {n} días
          </Chip>
        ))}
        <Chip pressed={!VALID_DAYS.includes(days)} aria-expanded={pickingDate} onClick={() => setPickingDate(!pickingDate)}>
          Otra fecha
        </Chip>
      </Chips>
      {pickingDate && (
        <div className="pt-3">
          <DatePicker label="Vigente hasta" value={quote.valid_until} from={today} onChange={(date) => form.setValue('valid_until', date)} />
        </div>
      )}
      <p className="pt-3 text-[15px]" id="quote-valid-until">
        Hasta el <strong>{longDate(quote.valid_until)}</strong>.
      </p>

      <div className="mt-5 border-t border-[var(--border)] pt-4">
        <Chips label="Más opciones">
          {EXTRAS.map((key) => (
            <Chip
              key={key}
              aria-expanded={extra === key}
              onClick={() => setExtra(extra === key ? null : key)}
              className={cn(
                'px-3.5 text-sm',
                extras[key].isSet && 'border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand-600)]',
                extra === key && 'border-primary',
              )}
            >
              {extras[key].label}
            </Chip>
          ))}
        </Chips>
        {extra && (
          <div key={extra} ref={reveal} className="flex flex-col gap-3 pt-3">
            {extra === 'discount' && (
              <>
                <PercentChips value={percent} groupPercent={groupPercent} onChange={onPercent} />
                <Amount id="quote-discount" label="O escribe cuánto le descuentas" value={discount} onChange={onDiscountAmount} />
              </>
            )}
            {extra === 'shipping' && (
              <Amount
                id="quote-shipping"
                label="Lo que le cobras por el envío"
                value={shipping}
                onChange={(amount) => form.setValue('shipping_cost', amount)}
              />
            )}
            {extra === 'notes' && (
              <textarea
                rows={2}
                aria-label="Nota para el cliente"
                placeholder="Aparece en el PDF de la cotización"
                value={quote.notes ?? ''}
                onChange={(event) => form.setValue('notes', event.target.value)}
                className="w-full text-base!"
              />
            )}
          </div>
        )}
      </div>
    </SheetBody>
  )
}
