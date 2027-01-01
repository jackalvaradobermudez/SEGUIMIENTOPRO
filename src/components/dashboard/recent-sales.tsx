import { SaleStatusBadge } from '@/components/sales/sale-status-badge'
import { Initials, Row, RowList } from '@/components/ui/kit'
import { formatCurrency, formatDateShort } from '@/lib/utils'
import type { SaleStatus } from '@/types/database'

export type RecentSale = {
  id: string
  sale_number: number
  sale_date: string
  total_amount: number
  status: SaleStatus
  clientName: string
}

export function RecentSales({ sales, currency }: { sales: RecentSale[]; currency: string }) {
  if (sales.length === 0) {
    return <p className="text-[15px] text-[var(--text-secondary)]">Aún no has registrado ventas.</p>
  }

  return (
    <RowList id="recent-sales">
      {sales.map((sale) => (
        <Row
          key={sale.id}
          href={`/dashboard/sales/${sale.id}`}
          lead={<Initials name={sale.clientName} className="size-11 text-sm" />}
          title={sale.clientName}
          detail={`Venta #${sale.sale_number} · ${formatDateShort(sale.sale_date)}`}
          amount={formatCurrency(sale.total_amount, currency)}
          note={<SaleStatusBadge status={sale.status} />}
        />
      ))}
    </RowList>
  )
}
