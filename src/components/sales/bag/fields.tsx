'use client'

import type { ReactNode } from 'react'
import { es } from 'react-day-picker/locale'
import { Calendar } from '@/components/ui/calendar'
import { Chip } from './parts'

/** Campos que comparten el cobro de una venta y la revisión de una cotización. */

const PERCENTS = [5, 10, 15, 20]
const pad = (n: number) => String(n).padStart(2, '0')
const toISO = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

// Se abre debajo de lo que se ve: hay que acercarlo.
export const reveal = (node: HTMLElement | null) => node?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })

export function DatePicker({ value, from, label, onChange }: { value: string; from?: string; label: string; onChange: (date: string) => void }) {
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

export function Amount({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (amount: number) => void }) {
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

export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex justify-between text-[15px] text-[var(--text-secondary)]">
    <span>{label}</span>
    <span className="tabular-nums">{children}</span>
  </div>
)

export const Chips = ({ label, children }: { label: string; children: ReactNode }) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-2">
    {children}
  </div>
)

/** Tocar el porcentaje elegido lo quita. */
export function PercentChips({
  value,
  groupPercent,
  onChange,
}: {
  value?: number
  groupPercent: number
  onChange: (percent: number | undefined) => void
}) {
  return (
    <Chips label="Porcentaje de descuento">
      {[...new Set([...PERCENTS, ...(groupPercent > 0 ? [groupPercent] : [])])]
        .sort((a, b) => a - b)
        .map((percent) => (
          <Chip key={percent} pressed={value === percent} onClick={() => onChange(value === percent ? undefined : percent)}>
            {percent} %
          </Chip>
        ))}
    </Chips>
  )
}
