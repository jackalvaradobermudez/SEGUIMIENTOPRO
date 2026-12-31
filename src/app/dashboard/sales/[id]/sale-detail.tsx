'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Plus, Ban, MessageCircle, Trash2 } from 'lucide-react'
import { SalePDFButton } from '@/components/shared/pdf-download-button'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Row, RowList } from '@/components/ui/kit'
import { SaleStatusBadge } from '@/components/sales/sale-status-badge'
import { PaymentForm } from '@/components/forms/payment-form'
import { PaymentsTable, type PaymentRow } from '@/components/tables/payments-table'
import { CollectionActionForm } from '@/components/forms/collection-action-form'
import { CollectionActionsTable } from '@/components/tables/collection-actions-table'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cancelSaleAction, deleteSaleAction } from '@/app/dashboard/sales/actions'
import { formatCurrency, formatDate, buildWhatsAppUrl } from '@/lib/utils'
import type { Installment, InstallmentStatus } from '@/lib/installments'
import { SaleProfitCard } from '@/components/sales/sale-profit-card'
import type { SaleProfit } from '@/lib/profit'
import { formatQuoteNumber } from '@/lib/quotes'
import type { Database } from '@/types/database'
import { BackNav } from '@/components/layout/back-nav'

type Sale = Database['public']['Tables']['sales']['Row']
type SaleItem = Database['public']['Tables']['sale_items']['Row']
type CollectionActionRow = Database['public']['Tables']['collection_actions']['Row']

export function SaleDetail({
  sale,
  clientName,
  clientPhone,
  items,
  payments,
  installments,
  profit,
  quote,
  collectionActions,
  currency,
  today,
  businessName,
  whatsAppMessage,
}: {
  sale: Sale
  clientName: string
  clientPhone: string | null
  items: SaleItem[]
  payments: PaymentRow[]
  installments: (Installment & { pending: number; status: InstallmentStatus })[]
  profit: SaleProfit | null
  quote: { id: string; quote_number: number } | null
  collectionActions: CollectionActionRow[]
  currency: string
  today: string
  businessName: string
  whatsAppMessage: string
}) {
  const router = useRouter()
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [collectionOpen, setCollectionOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  /** Si se devolvió lo abonado; null mientras no se responda. */
  const [refunded, setRefunded] = useState<boolean | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [typedNumber, setTypedNumber] = useState('')
  /** Con dinero o productos de por medio hay que escribir el número, para no borrar una venta real por error. */
  const needsNumber = sale.status !== 'cancelled' || sale.paid_amount > 0

  async function handleCancel() {
    setCancelling(true)
    const result = await cancelSaleAction(sale.id, sale.paid_amount > 0 ? refunded : null)
    if (result?.error) {
      toast.error(result.error)
      setCancelling(false)
      return
    }
    toast.success('Venta cancelada')
    setCancelOpen(false)
    setCancelling(false)
  }

  async function handleDelete() {
    setDeleting(true)
    const result = await deleteSaleAction(sale.id, needsNumber ? Number(typedNumber) : null)
    if ('error' in result) {
      toast.error(result.error)
      setDeleting(false)
      return
    }
    toast.success(`Venta #${sale.sale_number} eliminada`)
    router.replace('/dashboard/sales')
  }

  function handleCreateActionSuccess() {
    setCollectionOpen(false)
    router.refresh()
  }

  const canCancel = sale.status !== 'cancelled' && sale.status !== 'paid'
  const pendingBalance = sale.total_amount - sale.paid_amount
  const canPay = sale.status !== 'cancelled' && pendingBalance > 0

  return (
    <div className="dashboard-page animate-fade-in">
      <BackNav href="/dashboard/sales" label="Ventas" />
      <div className="page-header">
        <div>
          <h1 className="page-title">Venta #{sale.sale_number}</h1>
          <p className="page-subtitle">
            {formatDate(sale.sale_date)} ·{' '}
            <Link href={`/dashboard/clients/${sale.client_id}`} className="font-semibold text-primary">
              {clientName}
            </Link>{' '}
            ·{' '}
            <SaleStatusBadge status={sale.status} />
          </p>
          {quote && (
            <p className="page-subtitle">
              Viene de la{' '}
              <Link href={`/dashboard/quotes/${quote.id}`} className="text-primary" id="sale-quote-link">
                cotización {formatQuoteNumber(quote.quote_number)}
              </Link>
            </p>
          )}
        </div>

        <div className="header-quick-links">
          {canPay && (
            <Button onClick={() => setPaymentOpen(true)} id="register-payment-button" className="is-primary">
              <Plus />
              Registrar abono
            </Button>
          )}
          <SalePDFButton
            id="sale-pdf-download"
            sale={{
              sale_number: sale.sale_number,
              sale_date: sale.sale_date,
              sale_type: sale.sale_type,
              due_date: sale.due_date,
              total_amount: sale.total_amount,
              paid_amount: sale.paid_amount,
              discount: sale.discount ?? 0,
              notes: sale.notes,
              payment_method: sale.payment_method,
            }}
            client={{ name: clientName, phone: clientPhone }}
            items={items.map((it) => ({
              description: it.description,
              quantity: Number(it.quantity),
              unit_price: Number(it.unit_price),
              subtotal: it.subtotal,
            }))}
            business={{ name: businessName, currency }}
            installments={installments}
          />
          {clientPhone && (
            <a
              href={buildWhatsAppUrl(clientPhone, whatsAppMessage)}
              target="_blank"
              rel="noopener noreferrer"
              id="sale-detail-whatsapp"
              className="quick-link"
              aria-label="Contactar por WhatsApp"
            >
              <MessageCircle size={16} />
              WhatsApp
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_280px] xl:grid-rows-[auto_1fr]">
        <div className="flex min-w-0 flex-col gap-8 xl:row-span-2">
          <div>
            <h2 className="section-title mb-3">Productos</h2>
            <RowList id="sale-items">
              {items.map((item) => (
                <Row
                  key={item.id}
                  title={item.description}
                  detail={`${item.quantity} × ${formatCurrency(item.unit_price, currency)}`}
                  amount={formatCurrency(item.subtotal ?? 0, currency)}
                />
              ))}
            </RowList>
          </div>

          {installments.length > 0 && (
            <div id="sale-installments">
              <h2 className="section-title mb-3">Plan de cuotas</h2>
              <RowList>
                {installments.map((item) => (
                  <Row
                    key={item.number}
                    title={`Cuota ${item.number} de ${installments.length}`}
                    detail={
                      <>
                        <span className="block">{formatDate(item.due_date)}</span>
                        {item.pending > 0 && item.pending < item.amount && (
                          <span className="block">Falta {formatCurrency(item.pending, currency)}</span>
                        )}
                      </>
                    }
                    amount={formatCurrency(item.amount, currency)}
                    note={<SaleStatusBadge status={sale.status === 'cancelled' ? 'cancelled' : item.status} />}
                  />
                ))}
              </RowList>
            </div>
          )}

          <div>
            <h2 className="section-title mb-3">Pagos</h2>
            <PaymentsTable saleId={sale.id} payments={payments} currency={currency} />
          </div>

          <div>
            <div className="section-header mt-0!">
              <h2 className="section-title">Cobros que le hiciste</h2>
              <Button variant="outline" onClick={() => setCollectionOpen(true)} id="register-collection-button">
                <Plus />
                Anotar cobro
              </Button>
            </div>
            <CollectionActionsTable saleId={sale.id} actions={collectionActions} currency={currency} />
          </div>
        </div>

        <div className="order-first xl:order-none">
          <div className="flex h-fit flex-col gap-2 rounded-3xl border border-[var(--border)] bg-white p-5">
            <div className="flex items-center justify-between text-base">
              <span className="text-muted-foreground">Total</span>
              <span className="font-semibold">{formatCurrency(sale.total_amount, currency)}</span>
            </div>
            {Number(sale.shipping_cost ?? 0) > 0 && (
              <div className="flex items-center justify-between text-base">
                <span className="text-muted-foreground">Envío</span>
                <span>{formatCurrency(Number(sale.shipping_cost), currency)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-base">
              <span className="text-muted-foreground">Pagado</span>
              <span className="font-semibold">{formatCurrency(sale.paid_amount, currency)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 text-base">
              <span className="text-muted-foreground">Te debe</span>
              <span
                className="text-2xl font-bold tracking-tight tabular-nums"
                style={{ color: pendingBalance > 0 ? 'var(--warning)' : 'var(--success)' }}
              >
                {formatCurrency(pendingBalance, currency)}
              </span>
            </div>
          </div>
        </div>

        {/* En pantallas angostas va al final: con costos por completar es larga y taparía los productos. */}
        {profit && (
          <SaleProfitCard
            saleId={sale.id}
            profit={profit}
            missingItems={items.filter((item) => item.unit_cost == null)}
            currency={currency}
          />
        )}
      </div>

      <div className="mt-8 flex flex-wrap gap-2" id="sale-danger">
        {canCancel && (
          <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setCancelOpen(true)} id="cancel-sale-button">
            <Ban size={16} />
            Cancelar venta
          </Button>
        )}
        <Button
          variant="ghost"
          className="text-destructive hover:text-destructive"
          onClick={() => {
            setTypedNumber('')
            setDeleteOpen(true)
          }}
          id="delete-sale-button"
        >
          <Trash2 size={16} />
          Eliminar venta
        </Button>
      </div>

      <Dialog open={collectionOpen} onOpenChange={setCollectionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Qué pasó con este cobro?</DialogTitle>
            <DialogDescription>Venta #{sale.sale_number} &middot; {clientName}</DialogDescription>
          </DialogHeader>
          <CollectionActionForm
            saleId={sale.id}
            clientId={sale.client_id}
            today={today}
            onSuccess={handleCreateActionSuccess}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar abono</DialogTitle>
            <DialogDescription>Venta #{sale.sale_number}</DialogDescription>
          </DialogHeader>
          <PaymentForm
            saleId={sale.id}
            pendingBalance={pendingBalance}
            currency={currency}
            today={today}
            onSuccess={() => setPaymentOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Cancelar esta venta?</DialogTitle>
            <DialogDescription>
              La venta #{sale.sale_number} pasará a estado cancelada y los productos con control de inventario volverán al stock. Esta acción no se puede deshacer desde aquí.
            </DialogDescription>
          </DialogHeader>
          {sale.paid_amount > 0 && (
            <fieldset className="flex flex-col gap-2 text-sm" disabled={cancelling} id="cancel-refund">
              <legend className="mb-2 font-medium">
                El cliente ya abonó {formatCurrency(sale.paid_amount, currency)}. ¿Le devolviste ese dinero?
              </legend>
              {[
                { value: true, label: 'Sí, lo devolví', detail: 'Los abonos se anulan y dejan de sumar en lo recaudado.' },
                { value: false, label: 'No, me quedo con él', detail: 'Los abonos se conservan y siguen sumando en lo recaudado.' },
              ].map((option) => (
                <label
                  key={option.label}
                  className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border border-[var(--border)] p-3"
                >
                  <input
                    type="radio"
                    name="refunded"
                    className="mt-1"
                    checked={refunded === option.value}
                    onChange={() => setRefunded(option.value)}
                  />
                  <span>
                    <span className="block font-medium">{option.label}</span>
                    <span className="text-muted-foreground">{option.detail}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={cancelling}>
              Volver
            </Button>
            <Button variant="destructive" onClick={handleCancel} disabled={cancelling || (sale.paid_amount > 0 && refunded === null)} id="confirm-cancel-sale">
              {cancelling ? 'Cancelando...' : 'Cancelar venta'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={(open) => !deleting && setDeleteOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Eliminar la venta #{sale.sale_number}?</DialogTitle>
            <DialogDescription>
              Úsalo para ventas de prueba o registradas por error. Desaparece de tus listas, reportes y puntos, y no se puede deshacer desde la app.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm" id="delete-sale-effects">
            {sale.status !== 'cancelled' && <li>Los productos con control de inventario vuelven al stock.</li>}
            {sale.paid_amount > 0 && (
              <li>Los abonos por {formatCurrency(sale.paid_amount, currency)} se anulan y dejan de sumar en lo recaudado.</li>
            )}
            {quote && <li>La cotización {formatQuoteNumber(quote.quote_number)} queda disponible para convertirla otra vez.</li>}
            <li>El número {sale.sale_number} no se vuelve a usar.</li>
          </ul>
          {canCancel && (
            <p className="text-sm text-muted-foreground">
              Si la venta fue real y el cliente se arrepintió, usa «Cancelar venta»: así queda en el historial.
            </p>
          )}
          {needsNumber && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="delete-sale-number">Escribe {sale.sale_number} para confirmar</Label>
              <Input
                id="delete-sale-number"
                inputMode="numeric"
                autoComplete="off"
                value={typedNumber}
                onChange={(event) => setTypedNumber(event.target.value.trim())}
                disabled={deleting}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Volver
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting || (needsNumber && typedNumber !== String(sale.sale_number))}
              id="confirm-delete-sale"
            >
              {deleting ? 'Eliminando...' : 'Eliminar venta'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
