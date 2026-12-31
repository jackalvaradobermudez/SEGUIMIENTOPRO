'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Ban } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Row, RowList } from '@/components/ui/kit'
import { voidPaymentAction } from '@/app/dashboard/sales/[id]/payment-actions'
import { formatCurrency, formatDate, getPaymentMethodLabel } from '@/lib/utils'

export type PaymentRow = {
  id: string
  amount: number
  payment_date: string
  payment_method: string
  receipt_number: string | null
}

export function PaymentsTable({
  saleId,
  payments,
  currency,
}: {
  saleId: string
  payments: PaymentRow[]
  currency: string
}) {
  const [voidingId, setVoidingId] = useState<string | null>(null)

  async function handleVoid(paymentId: string) {
    setVoidingId(paymentId)
    const result = await voidPaymentAction(saleId, paymentId)
    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Abono anulado')
    }
    setVoidingId(null)
  }

  if (payments.length === 0) {
    return <p className="text-[15px] text-[var(--text-secondary)]">Todavía no te ha pagado.</p>
  }

  return (
    <RowList id="sale-payments">
      {payments.map((payment) => (
        <Row
          key={payment.id}
          title={formatCurrency(payment.amount, currency)}
          detail={
            <>
              {formatDate(payment.payment_date)} · {getPaymentMethodLabel(payment.payment_method)}
              {payment.receipt_number && ` · Recibo ${payment.receipt_number}`}
            </>
          }
          action={
            <Button
              variant="ghost"
              disabled={voidingId === payment.id}
              onClick={() => handleVoid(payment.id)}
              aria-label={`Anular el abono de ${formatCurrency(payment.amount, currency)}`}
            >
              <Ban />
              Anular
            </Button>
          }
        />
      ))}
    </RowList>
  )
}
