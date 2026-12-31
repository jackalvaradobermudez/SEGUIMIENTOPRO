'use client'

import { useState } from 'react'
import { ANNUAL_PRICE, annualSaving, cop, proPrice, type ProPeriod } from '@/lib/pro-plans'
import { UpgradeToProButton } from './upgrade-to-pro-button'

/** Elegir entre pagar PRO por mes o por año. */
export function PlanPicker({ label, paidAnnualBefore }: { label?: string; paidAnnualBefore: boolean }) {
  const [period, setPeriod] = useState<ProPeriod>('annual')
  const annual = proPrice('annual', paidAnnualBefore)
  const isLaunch = annual < ANNUAL_PRICE

  const options = [
    {
      period: 'annual' as const,
      name: 'Un año',
      price: annual,
      detail: `Ahorras ${cop(annualSaving(annual))} frente a pagar cada mes.`,
      renewal: isLaunch ? `Precio de lanzamiento, solo el primer año. Renovar cuesta ${cop(ANNUAL_PRICE)} al año.` : null,
    },
    { period: 'monthly' as const, name: 'Un mes', price: proPrice('monthly', paidAnnualBefore), detail: '30 días de PRO.', renewal: null },
  ]

  return (
    <div className="flex w-full flex-col gap-4">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Cuánto tiempo de PRO quieres pagar</legend>
        {options.map((option) => (
          <label
            key={option.period}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
              period === option.period ? 'border-[var(--brand-600)] bg-blue-50' : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="pro-period"
              value={option.period}
              checked={period === option.period}
              onChange={() => setPeriod(option.period)}
              className="mt-1 accent-[var(--brand-600)]"
            />
            <span className="text-sm text-[var(--text-secondary)]">
              <span className="block font-semibold text-[var(--text-primary)]">{option.name}</span>
              <span className="block font-outfit text-xl font-extrabold text-slate-900">{cop(option.price)}</span>
              <span className="block">{option.detail}</span>
              {option.renewal && <span className="mt-1 block font-medium text-[var(--text-primary)]">{option.renewal}</span>}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col items-start gap-2">
        <UpgradeToProButton label={label} period={period} />
        <p className="text-xs text-[var(--text-secondary)]">Es un solo pago. No se renueva ni se cobra solo.</p>
      </div>
    </div>
  )
}
