'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  MessageCircle,
  Pencil,
  Trash2,
  ShoppingCart,
  Phone,
  DollarSign,
  Cake,
  Bell,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Row, RowList, SectionTitle, Stat, Stats } from '@/components/ui/kit'
import { SaleStatusBadge } from '@/components/sales/sale-status-badge'
import { ConsentCard, type ConsentStatus } from '@/components/clients/consent-card'
import { ClientForm, type GroupOption } from '@/components/forms/client-form'
import { StatementPDFButton } from '@/components/shared/pdf-download-button'
import { deleteClientAction } from '@/app/dashboard/clients/actions'
import {
  formatCurrency,
  formatDate,
  buildWhatsAppUrl,
  getClientScore,
  getClientScoreLabel,
} from '@/lib/utils'
import { COLLECTION_TYPES, type CollectionTypeKey } from '@/lib/constants'
import type { ClientFormData } from '@/lib/validations/client'
import type { Database } from '@/types/database'
import { BackNav } from '@/components/layout/back-nav'

// Tipos derivados del schema real (nullable donde el schema lo dice)
type Client = Database['public']['Tables']['clients']['Row']
type Sale = Pick<
  Database['public']['Tables']['sales']['Row'],
  | 'id'
  | 'sale_number'
  | 'sale_date'
  | 'due_date'
  | 'total_amount'
  | 'paid_amount'
  | 'balance'
  | 'status'
>
type Payment = Pick<
  Database['public']['Tables']['payments']['Row'],
  'id' | 'sale_id' | 'amount' | 'payment_date' | 'payment_method' | 'receipt_number'
>
type CollectionAction = Database['public']['Tables']['collection_actions']['Row']
type Reminder = Database['public']['Tables']['reminders']['Row']

type TimelineEventType = 'sale' | 'payment' | 'collection' | 'reminder'
type TimelineIcon = TimelineEventType | 'birthday'

type TimelineEvent = {
  id: string
  date: string
  type: TimelineEventType
  title: string
  description?: string
  amount?: number
  link?: string
  icon: TimelineIcon
}

const TIMELINE_ICONS: Record<TimelineIcon, typeof ShoppingCart> = {
  sale: ShoppingCart,
  payment: DollarSign,
  collection: Phone,
  reminder: Bell,
  birthday: Cake,
}

const MAX_TIMELINE_EVENTS = 30

type ClientDetailProps = {
  client: Client
  sales: Sale[]
  payments: Payment[]
  collectionActions: CollectionAction[]
  reminders: Reminder[]
  totalDebt: number
  totalPurchased: number
  onTimePaymentsRatio: number
  /** Promedio de días después de la fecha acordada. */
  avgPaymentDays: number
  hasPaymentHistory: boolean
  daysSinceLastSale: number
  currency: string
  businessName: string
  whatsAppMessage: string
  groups: GroupOption[]
  groupName: string | null
  consents: ConsentStatus[]
}

export function ClientDetail({
  client,
  sales,
  payments,
  collectionActions,
  reminders,
  totalDebt,
  totalPurchased,
  onTimePaymentsRatio,
  avgPaymentDays,
  hasPaymentHistory,
  daysSinceLastSale,
  currency,
  businessName,
  whatsAppMessage,
  groups,
  groupName,
  consents,
}: ClientDetailProps) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    setDeleting(true)
    const result = await deleteClientAction(client.id)

    if (result?.error) {
      toast.error(result.error)
      setDeleting(false)
      return
    }

    toast.success(`Cliente ${client.name} eliminado`)
    setDeleteOpen(false)
    router.push('/dashboard/clients')
    router.refresh()
  }

  const clientScore = useMemo(
    () => getClientScore(onTimePaymentsRatio, avgPaymentDays, daysSinceLastSale),
    [onTimePaymentsRatio, avgPaymentDays, daysSinceLastSale],
  )

  const scoreLabel = useMemo(() => getClientScoreLabel(clientScore), [clientScore])

  const timeline = useMemo<TimelineEvent[]>(() => {
    const events: TimelineEvent[] = []

    for (const sale of sales) {
      events.push({
        id: `sale-${sale.id}`,
        date: sale.sale_date,
        type: 'sale',
        title: `Venta #${sale.sale_number}`,
        amount: sale.total_amount,
        link: `/dashboard/sales/${sale.id}`,
        icon: 'sale',
      })
    }

    for (const payment of payments) {
      events.push({
        id: `payment-${payment.id}`,
        date: payment.payment_date,
        type: 'payment',
        title: 'Te pagó',
        amount: payment.amount,
        link: `/dashboard/sales/${payment.sale_id}`,
        icon: 'payment',
      })
    }

    for (const action of collectionActions) {
      events.push({
        id: `collection-${action.id}`,
        date: action.action_date,
        type: 'collection',
        title: `Le cobraste: ${COLLECTION_TYPES[action.action_type as CollectionTypeKey]?.label ?? 'otro medio'}`,
        description: action.notes ?? undefined,
        amount: action.promised_amount ?? undefined,
        link: `/dashboard/sales/${action.sale_id}`,
        icon: 'collection',
      })
    }

    for (const reminder of reminders) {
      events.push({
        id: `reminder-${reminder.id}`,
        date: reminder.remind_at.slice(0, 10),
        type: 'reminder',
        title: reminder.title,
        description: reminder.description ?? undefined,
        icon: reminder.reminder_type === 'birthday' ? 'birthday' : 'reminder',
      })
    }

    return events
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, MAX_TIMELINE_EVENTS)
  }, [sales, payments, collectionActions, reminders])

  const contactSummary =
    [
      client.company,
      client.phone,
      client.email,
      groupName ? `Grupo: ${groupName}` : null,
    ]
      .filter(Boolean)
      .join(' · ') || 'Sin datos de contacto'

  if (editing) {
    const defaultValues: Partial<ClientFormData> = {
      name: client.name,
      phone: client.phone ?? '',
      email: client.email ?? '',
      address: client.address ?? '',
      company: client.company ?? '',
      id_number: client.id_number ?? '',
      birthday: client.birthday ?? '',
      notes: client.notes ?? '',
      group_id: client.group_id ?? '',
    }

    return (
      <div className="dashboard-page animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Editar cliente</h1>
            <p className="page-subtitle">{client.name}</p>
          </div>
          <Button
            variant="outline"
            onClick={() => setEditing(false)}
            id="cancel-edit-client"
          >
            Cancelar
          </Button>
        </div>
        <div className="max-w-xl">
          <ClientForm
            clientId={client.id}
            defaultValues={defaultValues}
            groups={groups}
            onSuccess={() => setEditing(false)}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard-page animate-fade-in">
      <BackNav href="/dashboard/clients" label="Clientes" />
      <div className="page-header">
        <div>
          <h1 className="page-title">{client.name}</h1>
          <p className="page-subtitle">{contactSummary}</p>
        </div>

        <div className="header-quick-links">
          <Link
            href={`/dashboard/sales/new?client_id=${client.id}`}
            id="new-sale-for-client"
            className="quick-link is-primary"
          >
            <ShoppingCart size={18} />
            Nueva venta
          </Link>
          {client.phone && (
            <a
              href={buildWhatsAppUrl(client.phone, whatsAppMessage)}
              target="_blank"
              rel="noopener noreferrer"
              id="client-whatsapp-button"
              className="quick-link"
            >
              <MessageCircle size={18} />
              WhatsApp
            </a>
          )}
          <Button variant="outline" onClick={() => setEditing(true)} id="edit-client-button">
            <Pencil />
            Editar
          </Button>
          <StatementPDFButton
            id="client-statement-pdf"
            client={{ name: client.name, phone: client.phone, email: client.email }}
            sales={sales.map((s) => ({
              sale_number: s.sale_number,
              sale_date: s.sale_date,
              due_date: s.due_date,
              total_amount: s.total_amount,
              paid_amount: s.paid_amount,
              balance: s.balance,
              status: s.status,
            }))}
            payments={payments.map((p) => ({
              payment_date: p.payment_date,
              amount: p.amount,
              payment_method: p.payment_method,
              sale_sale_number: sales.find(s => s.id === p.sale_id)?.sale_number,
            }))}
            business={{ name: businessName, currency }}
          />
        </div>
      </div>

      <Stats>
        <Stat
          label="Te debe"
          value={formatCurrency(totalDebt, currency)}
          tone={totalDebt > 0 ? 'warning' : 'success'}
          detail={totalDebt > 0 ? undefined : 'Está al día'}
        />
        <Stat label="Te ha comprado" value={formatCurrency(totalPurchased, currency)} />
        <Stat
          label="Última compra"
          value={sales.length === 0 ? '—' : daysSinceLastSale === 0 ? 'Hoy' : `Hace ${daysSinceLastSale} ${daysSinceLastSale === 1 ? 'día' : 'días'}`}
        />
        <Stat
          label="Cómo te paga"
          value={hasPaymentHistory ? scoreLabel.label : 'Aún no se sabe'}
          detail={
            !hasPaymentHistory
              ? 'Todavía no te ha hecho pagos'
              : onTimePaymentsRatio === 1
                ? 'Siempre a tiempo'
                : `${Math.round(onTimePaymentsRatio * 100)} % a tiempo${avgPaymentDays > 0 ? `; ${avgPaymentDays} ${avgPaymentDays === 1 ? 'día' : 'días'} de atraso en promedio` : ''}`
          }
        />
      </Stats>

      <SectionTitle>Sus compras</SectionTitle>
      {sales.length === 0 ? (
        <p className="text-[15px] text-[var(--text-secondary)]">Aún no te ha comprado.</p>
      ) : (
        <RowList id="client-sales">
          {sales.map((sale) => {
            const owes = sale.status !== 'cancelled' && (sale.balance ?? 0) > 0
            return (
              <Row
                key={sale.id}
                href={`/dashboard/sales/${sale.id}`}
                title={`Venta #${sale.sale_number}`}
                detail={
                  <>
                    <span className="block">{formatDate(sale.sale_date)}</span>
                    {owes && sale.paid_amount > 0 && <span className="block">Debe {formatCurrency(sale.balance ?? 0, currency)}</span>}
                  </>
                }
                amount={formatCurrency(sale.total_amount, currency)}
                note={<SaleStatusBadge status={sale.status} />}
              />
            )
          })}
        </RowList>
      )}

      {/* Timeline */}
      <SectionTitle>Historial</SectionTitle>
      {timeline.length === 0 ? (
        <p className="text-[15px] text-[var(--text-secondary)]">Aquí verás sus compras, pagos y mensajes.</p>
      ) : (
        <RowList id="client-timeline">
          {timeline.map((event) => {
            const Icon = TIMELINE_ICONS[event.icon]
            return (
              <Row
                key={event.id}
                href={event.link}
                lead={
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-plum">
                    <Icon className="size-5" aria-hidden />
                  </span>
                }
                title={event.title}
                detail={
                  <>
                    <span className="block">{formatDate(event.date)}</span>
                    {event.description && <span className="block">{event.description}</span>}
                  </>
                }
                amount={event.amount != null ? formatCurrency(event.amount, currency) : undefined}
              />
            )
          })}
        </RowList>
      )}

      <div className="mt-8">
        <ConsentCard client={client} businessName={businessName} consents={consents} />
      </div>

      <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleteOpen(true)} id="delete-client-button">
        <Trash2 />
        Eliminar cliente
      </Button>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{totalDebt > 0 ? 'Este cliente tiene deuda' : '¿Eliminar cliente?'}</DialogTitle>
            <DialogDescription>
              {totalDebt > 0
                ? `${client.name} debe ${formatCurrency(totalDebt, currency)}. Registra el pago o cancela la venta antes de eliminarlo, para no perder de vista ese dinero.`
                : `Esta acción ocultará a ${client.name} de tu lista de clientes. Los datos históricos se conservan y podrás recuperarlos contactando soporte.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={deleting}
            >
              {totalDebt > 0 ? 'Entendido' : 'Cancelar'}
            </Button>
            {totalDebt === 0 && (
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={deleting}
                id="confirm-delete-client"
              >
                {deleting ? 'Eliminando…' : 'Eliminar'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}