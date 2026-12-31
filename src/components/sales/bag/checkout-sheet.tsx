'use client'

import { useState, type ReactNode } from 'react'
import { useWatch, type UseFormReturn } from 'react-hook-form'
import { es } from 'react-day-picker/locale'
import { CalendarClock, CircleCheck, Layers } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import { PAYMENT_METHOD_OPTIONS } from '@/lib/constants'
import { MAX_INSTALLMENTS, buildInstallmentPlan, type InstallmentFrequency } from '@/lib/installments'
import { daysUntil, formatUnits, type findShortages } from '@/lib/inventory'
import { TERMS, firstInstallment, type PayMode } from '@/lib/sale-bag'
import { longDate } from '@/lib/sale-receipt'
import { addDaysISO } from '@/lib/time'
import { cn, formatCurrency } from '@/lib/utils'
import type { SaleFormData } from '@/lib/validations/sale'
import { BigButton, Chip, SheetBody } from './parts'

const MODES = [
  { value: 'now', label: 'Ya me pagó', icon: CircleCheck },
  { value: 'later', label: 'Me paga después', icon: CalendarClock },
  { value: 'parts', label: 'En cuotas', icon: Layers },
] as const

const COUNTS = [2, 3, 4, 6]
const FREQUENCIES: [InstallmentFrequency, string][] = [
  ['weekly', 'Cada semana'],
  ['biweekly', 'Cada 15 días'],
  ['monthly', 'Cada mes'],
]
const PERCENTS = [5, 10, 15, 20]
const EXTRAS = ['discount', 'shipping', 'notes', 'date'] as const
type Extra = (typeof EXTRAS)[number]

const pad = (n: number) => String(n).padStart(2, '0')
const toISO = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

// Se abre debajo de lo que se ve: hay que acercarlo.
const reveal = (node: HTMLElement | null) => node?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })

function DatePicker({ value, from, label, onChange }: { value: string; from?: string; label: string; onChange: (date: string) => void }) {
  const selected = value ? new Date(`${value}T00:00:00`) : undefined
  return (
    <div ref={reveal} role="group" aria-label={label} className="rounded-2xl border border-[var(--border)] p-1">
      <Calendar
        mode="single"
        locale={es}
        className="w-full! bg-transparent [--cell-size:--spacing(9)]"
        selected={selected}
        defaultMonth={selected}
        disabled={from ? { before: new Date(`${from}T00:00:00`) } : undefined}
        // Tocar el día ya elegido lo desmarca, y aquí siempre se necesita una fecha.
        onSelect={(date) => date && onChange(toISO(date))}
      />
    </div>
  )
}

function Amount({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (amount: number) => void }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={id}>
      {label}
      <input
        id={id}
        type="number"
        min={0}
        step="0.01"
        inputMode="decimal"
        placeholder="0"
        value={value || ''}
        onChange={(event) => onChange(Math.max(event.target.valueAsNumber || 0, 0))}
        className="h-12 w-full text-base!"
      />
    </label>
  )
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex justify-between text-[15px] text-[var(--text-secondary)]">
    <span>{label}</span>
    <span className="tabular-nums">{children}</span>
  </div>
)

const Chips = ({ label, children }: { label: string; children: ReactNode }) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-2">
    {children}
  </div>
)

export type Discount = {
  /** Lo que se descuenta, ya calculado. */
  amount: number
  percent?: number
  /** Viene del grupo del cliente. */
  fromGroup: boolean
  groupPercent: number
}

/** ¿Cómo te paga? Lo demás (descuento, envío, nota y fecha) queda a un toque, sin estorbar. */
export function CheckoutSheet({
  form,
  clientName,
  mode,
  onMode,
  subtotal,
  discount,
  total,
  currency,
  today,
  creditDays,
  shortages,
  submitting,
  onPercent,
  onDiscountAmount,
  onSaleDate,
  onSubmit,
}: {
  form: UseFormReturn<SaleFormData>
  clientName: string
  mode: PayMode | null
  onMode: (mode: PayMode) => void
  subtotal: number
  discount: Discount
  total: number
  currency: string
  today: string
  /** Plazo del grupo del cliente, 0 si no tiene. */
  creditDays: number
  shortages: ReturnType<typeof findShortages>
  submitting: boolean
  onPercent: (percent: number | undefined) => void
  onDiscountAmount: (amount: number) => void
  onSaleDate: (date: string) => void
  onSubmit: () => void
}) {
  const [extra, setExtra] = useState<Extra | null>(null)
  const [pickingDue, setPickingDue] = useState(false)
  const sale = useWatch({ control: form.control }) as SaleFormData
  const money = (amount: number) => formatCurrency(amount, currency)
  const dueDate = sale.due_date ?? ''
  const count = Number(sale.installments)
  const [customCount, setCustomCount] = useState(count > 1 && !COUNTS.includes(count))
  const shipping = Number(sale.shipping_cost) || 0
  const terms = [...new Set([...TERMS, ...(creditDays > 0 ? [creditDays] : [])])].sort((a, b) => a - b)
  const term = dueDate ? daysUntil(dueDate, sale.sale_date) : 0
  const validCount = Number.isInteger(count) && count > 1 && count <= MAX_INSTALLMENTS
  const plan =
    mode === 'parts' && dueDate && validCount
      ? buildInstallmentPlan({ total, count, firstDueDate: dueDate, frequency: sale.installment_frequency })
      : []

  function changeFrequency(frequency: InstallmentFrequency) {
    // La primera cuota se mueve con la frecuencia, salvo que se haya elegido a mano.
    if (dueDate === firstInstallment(sale.sale_date, sale.installment_frequency)) {
      form.setValue('due_date', firstInstallment(sale.sale_date, frequency))
    }
    form.setValue('installment_frequency', frequency)
  }

  const extras: Record<Extra, { label: string; isSet: boolean }> = {
    discount: {
      label: discount.amount > 0 ? `Descuento: ${discount.percent ? `${discount.percent} %` : money(discount.amount)}` : 'Descuento',
      isSet: discount.amount > 0,
    },
    shipping: { label: shipping > 0 ? `Envío: ${money(shipping)}` : 'Envío', isSet: shipping > 0 },
    notes: { label: sale.notes ? 'Nota agregada' : 'Nota', isSet: Boolean(sale.notes) },
    date: { label: sale.sale_date === today ? 'Fecha: hoy' : `Fecha: ${longDate(sale.sale_date)}`, isSet: sale.sale_date !== today },
  }

  const missing =
    mode === null
      ? 'Elige cómo te paga'
      : mode === 'parts' && !validCount
        ? 'Escribe cuántas cuotas'
        : mode === 'parts' && plan.length === 0
          ? 'El total es muy bajo para esas cuotas'
          : null

  return (
    <SheetBody
      title="¿Cómo te paga?"
      footer={
        <BigButton onClick={onSubmit} disabled={submitting || missing !== null} id="sale-form-submit">
          {submitting ? 'Registrando…' : (missing ?? 'Confirmar venta')}
        </BigButton>
      }
    >
      <p className="text-[15px] text-[var(--text-secondary)]">{clientName}</p>
      <p className="text-4xl font-bold tabular-nums tracking-tight" id="sale-total">
        {money(total)}
      </p>
      {(discount.amount > 0 || shipping > 0) && (
        <div className="mt-2 flex flex-col gap-1">
          <Row label="Productos">{money(subtotal)}</Row>
          {discount.amount > 0 && (
            <Row label={discount.fromGroup ? `Descuento del grupo (${discount.percent} %)` : 'Descuento'}>-{money(discount.amount)}</Row>
          )}
          {shipping > 0 && <Row label="Envío">{money(shipping)}</Row>}
        </div>
      )}

      <div role="group" aria-label="Forma de pago" className="mt-4 grid grid-cols-3 gap-2" id="pay-modes">
        {MODES.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => {
              setPickingDue(false)
              setCustomCount(false)
              onMode(value)
            }}
            className={cn(
              'flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border-2 px-1 text-[15px] font-semibold leading-tight transition-colors',
              mode === value ? 'border-primary bg-[var(--brand-soft)] text-[var(--brand-600)]' : 'border-[var(--border)] hover:bg-slate-50',
            )}
          >
            <Icon className="size-6" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {mode === 'now' && (
          <Chips label="Con qué te pagó">
            {PAYMENT_METHOD_OPTIONS.map(({ value, label }) => (
              <Chip key={value} pressed={sale.payment_method === value} onClick={() => form.setValue('payment_method', value)}>
                {label}
              </Chip>
            ))}
          </Chips>
        )}

        {mode === 'later' && (
          <>
            <Chips label="Cuándo te paga">
              {terms.map((days) => (
                <Chip
                  key={days}
                  pressed={term === days}
                  onClick={() => {
                    setPickingDue(false)
                    form.setValue('due_date', addDaysISO(sale.sale_date, days))
                  }}
                >
                  En {days} días
                </Chip>
              ))}
              <Chip pressed={!terms.includes(term)} aria-expanded={pickingDue} onClick={() => setPickingDue(!pickingDue)}>
                Otra fecha
              </Chip>
            </Chips>
            {pickingDue && (
              <DatePicker label="Fecha de pago" value={dueDate} from={sale.sale_date} onChange={(date) => form.setValue('due_date', date)} />
            )}
            <p className="text-[15px]" id="due-summary">
              Te paga el <strong>{longDate(dueDate)}</strong>.
            </p>
          </>
        )}

        {mode === 'parts' && (
          <>
            <Chips label="Cuántas cuotas">
              {COUNTS.map((n) => (
                <Chip
                  key={n}
                  pressed={!customCount && count === n}
                  onClick={() => {
                    setCustomCount(false)
                    form.setValue('installments', n)
                  }}
                >
                  {n} cuotas
                </Chip>
              ))}
              <Chip pressed={customCount} onClick={() => setCustomCount(true)}>
                Otro número
              </Chip>
            </Chips>
            {customCount && (
              <input
                type="number"
                min={2}
                max={MAX_INSTALLMENTS}
                inputMode="numeric"
                autoFocus
                aria-label="Número de cuotas"
                placeholder={`De 2 a ${MAX_INSTALLMENTS}`}
                value={count || ''}
                onChange={(event) => form.setValue('installments', event.target.valueAsNumber || 0)}
                className="h-12 w-40 text-base!"
              />
            )}
            <Chips label="Cada cuánto">
              {FREQUENCIES.map(([value, label]) => (
                <Chip key={value} pressed={sale.installment_frequency === value} onClick={() => changeFrequency(value)}>
                  {label}
                </Chip>
              ))}
            </Chips>
            {plan.length > 0 && (
              <ol className="max-h-56 overflow-y-auto rounded-2xl bg-slate-50 px-4 py-2" id="installment-preview">
                {plan.map((item) => (
                  <li key={item.number} className="flex justify-between py-1.5 text-[15px]">
                    <span>{longDate(item.due_date)}</span>
                    <span className="font-semibold tabular-nums">{money(item.amount)}</span>
                  </li>
                ))}
              </ol>
            )}
            <button
              type="button"
              aria-expanded={pickingDue}
              onClick={() => setPickingDue(!pickingDue)}
              className="min-h-11 self-start text-[15px] font-semibold text-primary"
            >
              Cambiar la fecha de la primera cuota
            </button>
            {pickingDue && (
              <DatePicker label="Primera cuota" value={dueDate} from={sale.sale_date} onChange={(date) => form.setValue('due_date', date)} />
            )}
          </>
        )}
      </div>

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
                <Chips label="Porcentaje de descuento">
                  {[...new Set([...PERCENTS, ...(discount.groupPercent > 0 ? [discount.groupPercent] : [])])]
                    .sort((a, b) => a - b)
                    .map((percent) => (
                      <Chip
                        key={percent}
                        pressed={discount.percent === percent}
                        onClick={() => onPercent(discount.percent === percent ? undefined : percent)}
                      >
                        {percent} %
                      </Chip>
                    ))}
                </Chips>
                <Amount id="sale-discount" label="O escribe cuánto le descuentas" value={discount.amount} onChange={onDiscountAmount} />
              </>
            )}
            {extra === 'shipping' && (
              <Amount
                id="sale-shipping"
                label="Lo que le cobras por el envío"
                value={shipping}
                onChange={(amount) => form.setValue('shipping_cost', amount)}
              />
            )}
            {extra === 'notes' && (
              <textarea
                rows={2}
                aria-label="Nota de la venta"
                placeholder="Algo que quieras recordar"
                value={sale.notes ?? ''}
                onChange={(event) => form.setValue('notes', event.target.value)}
                className="w-full text-base!"
              />
            )}
            {extra === 'date' && <DatePicker label="Fecha de la venta" value={sale.sale_date} onChange={onSaleDate} />}
          </div>
        )}
      </div>

      {shortages.length > 0 && (
        <div className="mt-4 rounded-2xl bg-[var(--warning-soft)] p-4 text-sm" id="sale-shortages" role="status">
          <p className="font-semibold">No te alcanza lo que tienes en casa</p>
          {shortages.map((item) => (
            <p key={item.id}>
              {item.description}: vendes {formatUnits(item.quantity)} y tienes {formatUnits(item.available)}.
            </p>
          ))}
          <p>Puedes vender igual, pero tu inventario quedará en negativo.</p>
        </div>
      )}
    </SheetBody>
  )
}
