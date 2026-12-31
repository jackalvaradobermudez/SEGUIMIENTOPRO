'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { convertQuoteAction } from '@/app/dashboard/quotes/actions'
import { SummaryRow } from '@/components/quotes/quote-lines'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PAYMENT_METHOD_OPTIONS } from '@/lib/constants'
import {
  INSTALLMENT_FREQUENCIES,
  MAX_INSTALLMENTS,
  buildInstallmentPlan,
  type InstallmentFrequency,
} from '@/lib/installments'
import type { checkQuoteItems } from '@/lib/quotes'
import { formatCurrency, formatDate, getPaymentMethodLabel } from '@/lib/utils'
import type { PaymentMethod } from '@/types/database'

const OPTIONS = [
  { key: '0', label: 'Hoy' },
  { key: '2', label: '2 cuotas' },
  { key: '3', label: '3 cuotas' },
  { key: '4', label: '4 cuotas' },
  { key: 'other', label: 'Otro plan' },
]

export function ConvertForm({
  quoteId,
  clientName,
  total,
  expiredOn,
  checks,
  today,
  firstDueDate,
  currency,
}: {
  quoteId: string
  clientName: string
  total: number
  expiredOn: string | null
  checks: ReturnType<typeof checkQuoteItems>
  today: string
  firstDueDate: string
  currency: string
}) {
  const [option, setOption] = useState('0')
  const [otherCount, setOtherCount] = useState('1')
  const [firstDate, setFirstDate] = useState(firstDueDate)
  const [frequency, setFrequency] = useState<InstallmentFrequency>('biweekly')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [saving, startSaving] = useTransition()

  const money = (value: number) => formatCurrency(value, currency)
  const count = Number(option === 'other' ? otherCount : option)
  const validCount = Number.isInteger(count) && count >= (option === 'other' ? 1 : 0) && count <= MAX_INSTALLMENTS
  const onCredit = option !== '0'
  const plan =
    onCredit && validCount && firstDate
      ? buildInstallmentPlan({ total, count, firstDueDate: firstDate, frequency })
      : []
  const hasWarnings = !!expiredOn || checks.shortages.length > 0 || checks.priceChanges.length > 0

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    startSaving(async () => {
      const result = await convertQuoteAction(quoteId, {
        installments: count,
        frequency,
        first_due_date: onCredit ? firstDate : '',
        payment_method: method,
        total,
      })
      if (result?.error) toast.error(result.error)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-6" id="convert-quote-form">
      <QuoteCard>
        <p className="text-base font-semibold">{clientName}</p>
        <SummaryRow label="Total" value={money(total)} />
      </QuoteCard>

      <QuoteCard title="¿Cómo te va a pagar?">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="group" aria-label="Forma de pago">
          {OPTIONS.map(({ key, label }) => (
            <Button
              key={key}
              type="button"
              variant={option === key ? 'default' : 'outline'}
              aria-pressed={option === key}
              onClick={() => setOption(key)}
              className="h-11"
            >
              {label}
            </Button>
          ))}
        </div>

        {onCredit && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {option === 'other' && (
              <label className="flex flex-col gap-1.5 font-medium">
                Número de pagos
                <Input
                  type="number"
                  min={1}
                  max={MAX_INSTALLMENTS}
                  required
                  value={otherCount}
                  onChange={(event) => setOtherCount(event.target.value)}
                />
              </label>
            )}
            <label className="flex flex-col gap-1.5 font-medium">
              {count === 1 ? 'Fecha del pago' : 'Fecha de la primera cuota'}
              <Input type="date" min={today} required value={firstDate} onChange={(event) => setFirstDate(event.target.value)} />
            </label>
            {count > 1 && (
              <div className="flex flex-col gap-1.5 font-medium">
                <span id="convert-frequency-label">Frecuencia</span>
                <Select value={frequency} onValueChange={(value) => value && setFrequency(value)}>
                  <SelectTrigger className="w-full" aria-labelledby="convert-frequency-label">
                    <SelectValue>{INSTALLMENT_FREQUENCIES[frequency]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(INSTALLMENT_FREQUENCIES).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        )}

        {plan.length > 0 && (
          <ol className="flex max-h-60 flex-col divide-y divide-[var(--border)] overflow-y-auto" id="convert-plan">
            {plan.map((item) => (
              <li key={item.number} className="flex justify-between py-2.5">
                <span>{formatDate(item.due_date)}</span>
                <span className="font-semibold tabular-nums">{money(item.amount)}</span>
              </li>
            ))}
          </ol>
        )}

        <div className="flex flex-col gap-1.5 font-medium">
          <span id="convert-method-label">Método de pago</span>
          <Select value={method} onValueChange={(value) => value && setMethod(value)}>
            <SelectTrigger className="w-full sm:w-56" aria-labelledby="convert-method-label">
              <SelectValue>{getPaymentMethodLabel(method)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_METHOD_OPTIONS.map((item) => (
                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </QuoteCard>

      <QuoteCard title="Antes de guardar" id="convert-checks" className={hasWarnings ? 'bg-[var(--warning-soft)]' : ''}>
        {expiredOn && <p>La cotización venció el {formatDate(expiredOn)}. Confirma que mantienes estos precios.</p>}
        {checks.shortages.length === 0 ? (
          <SummaryRow label="Existencias" value="Alcanzan" />
        ) : (
          checks.shortages.map((item) => (
            <p key={item.description}>
              <strong>{item.description}</strong>: necesitas {item.quantity} y tienes {item.available}.
            </p>
          ))
        )}
        {checks.priceChanges.length === 0 ? (
          <SummaryRow label="Precios desde la cotización" value="Sin cambios" />
        ) : (
          checks.priceChanges.map((item) => (
            <p key={item.description}>
              <strong>{item.description}</strong>: su precio pasó de {money(item.before)} a {money(item.now)}. La venta usa el cotizado.
            </p>
          ))
        )}
        {hasWarnings && (
          <Link href={`/dashboard/quotes/${quoteId}/edit`} className="text-primary underline">
            Ajustar precios o cantidades
          </Link>
        )}
      </QuoteCard>

      <div className="flex flex-col gap-2">
        <Button type="submit" size="lg" className="w-full" disabled={saving || !validCount} id="convert-quote-submit">
          {saving ? 'Registrando...' : hasWarnings ? 'Registrar venta de todos modos' : 'Registrar venta'}
        </Button>
        <p className="text-center text-sm text-[var(--text-secondary)]">
          {onCredit ? 'Descuenta las existencias y crea los cobros.' : 'Descuenta las existencias y registra el pago completo.'}
        </p>
      </div>
    </form>
  )
}
