import { Stat, Stats } from '@/components/ui/kit'
import { formatCurrency } from '@/lib/utils'

export type KpiData = {
  pendingBalance: number
  clientsWithDebt: number
  overdueBalance: number
  monthTotal: number
  monthSalesCount: number
  monthCollected: number
  collectedToday: number
  prevMonthTotal: number
  prevMonthCollected: number
}

function change(current: number, previous: number) {
  if (previous <= 0) return null
  const percent = Math.round(((current - previous) / previous) * 100)
  if (percent === 0) return null
  return `${Math.abs(percent)} % ${percent > 0 ? 'más' : 'menos'} que el mes pasado`
}

export function KpiCards({ data, currency }: { data: KpiData; currency: string }) {
  const money = (amount: number) => formatCurrency(amount, currency)
  return (
    <Stats>
      <Stat
        id="kpi-pending"
        href="/dashboard/collections"
        label="Te deben"
        value={money(data.pendingBalance)}
        detail={data.clientsWithDebt === 1 ? '1 cliente' : `${data.clientsWithDebt} clientes`}
      />
      <Stat
        id="kpi-overdue"
        href="/dashboard/collections/aging"
        label="Ya se venció"
        value={money(data.overdueBalance)}
        tone={data.overdueBalance > 0 ? 'danger' : 'default'}
        detail={
          data.overdueBalance > 0 && data.pendingBalance > 0
            ? `${Math.round((data.overdueBalance / data.pendingBalance) * 100)} % de lo que te deben`
            : 'Nadie está atrasado'
        }
      />
      <Stat
        id="kpi-month-sales"
        href="/dashboard/sales"
        label="Vendiste este mes"
        value={money(data.monthTotal)}
        detail={change(data.monthTotal, data.prevMonthTotal) ?? (data.monthSalesCount === 1 ? '1 venta' : `${data.monthSalesCount} ventas`)}
      />
      <Stat
        id="kpi-month-collected"
        href="/dashboard/collections"
        label="Te pagaron este mes"
        value={money(data.monthCollected)}
        detail={data.collectedToday > 0 ? `${money(data.collectedToday)} hoy` : change(data.monthCollected, data.prevMonthCollected)}
      />
    </Stats>
  )
}
