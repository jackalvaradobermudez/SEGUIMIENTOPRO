import { SaleStatusBadge } from '@/components/sales/sale-status-badge'
import { Initials, Row } from '@/components/ui/kit'
import { formatCurrency, formatDateNear } from '@/lib/utils'
import type { SaleStatus } from '@/types/database'

export interface SaleRow {
  id: string
  sale_number: number
  clientName: string
  clientEmail: string | null
  saleDate: string
  total: number
  paid: number
  balance: number
  status: SaleStatus
}

export function SalesTableRow({ sale, currency }: { sale: SaleRow; currency: string }) {
  const owes = sale.status !== 'cancelled' && sale.balance > 0
  return (
    <Row
      href={`/dashboard/sales/${sale.id}`}
      lead={<Initials name={sale.clientName} className="size-11 text-sm" />}
      title={sale.clientName}
      detail={
        <>
          <span className="block">
            Venta #{sale.sale_number} · {formatDateNear(sale.saleDate)}
          </span>
          {owes && sale.paid > 0 && <span className="block">Debe {formatCurrency(sale.balance, currency)}</span>}
        </>
      }
      amount={formatCurrency(sale.total, currency)}
      amountTone={sale.status === 'cancelled' ? 'quiet' : 'default'}
      note={<SaleStatusBadge status={sale.status} />}
    />
  )
}
