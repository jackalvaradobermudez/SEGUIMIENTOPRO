import { daysInMonth } from '@/lib/time'

export const MAX_INSTALLMENTS = 60

export const INSTALLMENT_FREQUENCIES = {
  weekly: 'Cada semana',
  biweekly: 'Cada 15 días',
  monthly: 'Cada mes',
} as const

export type InstallmentFrequency = keyof typeof INSTALLMENT_FREQUENCIES

export type Installment = { number: number; due_date: string; amount: number }

export type InstallmentStatus = 'paid' | 'partial' | 'pending' | 'overdue'

const pad2 = (n: number): string => String(n).padStart(2, '0')

export function dueDateAt(first: string, index: number, frequency: InstallmentFrequency): string {
  const [year, month, day] = first.split('-').map(Number)
  if (frequency === 'monthly') {
    const months = month - 1 + index
    const y = year + Math.floor(months / 12)
    const m = (months % 12) + 1
    return `${y}-${pad2(m)}-${pad2(Math.min(day, daysInMonth(y, m)))}`
  }
  const step = frequency === 'weekly' ? 7 : 15
  return new Date(Date.UTC(year, month - 1, day + index * step)).toISOString().slice(0, 10)
}

/**
 * Reparte `total` en cuotas iguales; la última absorbe el redondeo.
 * Sin centavos cuando el total no los tiene (COP).
 */
export function buildInstallmentPlan(params: {
  total: number
  count: number
  firstDueDate: string
  frequency: InstallmentFrequency
}): Installment[] {
  const { total, count, firstDueDate, frequency } = params
  const unitsPerPeso = Number.isInteger(total) ? 1 : 100
  const totalUnits = Math.round(total * unitsPerPeso)
  const base = Math.floor(totalUnits / count)
  if (base <= 0) return []

  return Array.from({ length: count }, (_, i) => ({
    number: i + 1,
    due_date: dueDateAt(firstDueDate, i, frequency),
    amount: (i === count - 1 ? totalUnits - base * (count - 1) : base) / unitsPerPeso,
  }))
}

/** Aplica los abonos en orden: primero se cubre la cuota 1, luego la 2, etc. */
export function applyPayments<T extends Installment>(
  plan: T[],
  paidAmount: number,
  today: string,
): (T & { pending: number; status: InstallmentStatus })[] {
  let remaining = Math.round(paidAmount * 100)
  return [...plan]
    .sort((a, b) => a.number - b.number)
    .map((item) => {
      const amount = Math.round(item.amount * 100)
      const covered = Math.min(amount, remaining)
      remaining -= covered
      const pending = (amount - covered) / 100
      let status: InstallmentStatus = 'pending'
      if (pending === 0) status = 'paid'
      else if (item.due_date < today) status = 'overdue'
      else if (covered > 0) status = 'partial'
      return { ...item, pending, status }
    })
}

/** Lo que se le cobra hoy al cliente: lo vencido o, si está al día, la próxima cuota. */
export function amountDueNow(items: { pending: number; status: InstallmentStatus }[]): number {
  const overdue = items.filter((i) => i.status === 'overdue')
  if (overdue.length > 0) return overdue.reduce((sum, i) => sum + i.pending, 0)
  return items.find((i) => i.pending > 0)?.pending ?? 0
}

/** Texto " · Cuota 2 de 3", o vacío si la venta no tiene plan. */
export function installmentLabel(number: number | null | undefined, count: number | null | undefined): string {
  return number && count ? ` · Cuota ${number} de ${count}` : ''
}
