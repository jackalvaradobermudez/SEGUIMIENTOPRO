import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { Initials, Row, RowList } from '@/components/ui/kit'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getEffectiveSaleStatus } from '@/lib/sale-status'
import { todayISO } from '@/lib/time'
import { formatCurrency, formatDateNear, buildWhatsAppUrl } from '@/lib/utils'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Cobros por etapa — SeguimientoPro' }

const STAGES = [
  { key: 'overdue', label: 'Vencidas', detail: 'por cobrar' },
  { key: 'partial', label: 'Con abonos', detail: 'por cobrar' },
  { key: 'pending', label: 'Sin pagos todavía', detail: 'por cobrar' },
  { key: 'paid', label: 'Pagadas', detail: 'recibido' },
] as const

/** Las pagadas son historia: solo las últimas. */
const PAID_VISIBLE = 5

type SaleRow = {
  id: string
  sale_number: number
  due_date: string | null
  balance: number | null
  paid_amount: number
  status: string
  client_id: string
}

export default async function PipelinePage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const [{ data: sales }, { data: clients }] = await Promise.all([
    supabase
      .from('sales')
      .select('id, sale_number, due_date, balance, paid_amount, status, client_id')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .neq('status', 'cancelled')
      .order('due_date', { ascending: true }),
    supabase
      .from('clients')
      .select('id, name, phone')
      .eq('business_id', business.id)
      .is('deleted_at', null),
  ])

  const clientMap = new Map((clients ?? []).map((c) => [c.id, c]))

  const groups: Record<string, SaleRow[]> = { pending: [], partial: [], overdue: [], paid: [] }
  const today = todayISO(business.timezone)
  for (const s of sales ?? []) groups[getEffectiveSaleStatus(s, today)]?.push(s)

  groups.paid.reverse()

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cobros por etapa</h1>
          <p className="page-subtitle">Tus ventas según lo que falta por pagarte</p>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-x-8 lg:grid-cols-2">
        {STAGES.map((stage) => {
          const rows = groups[stage.key] ?? []
          const isPaid = stage.key === 'paid'
          const total = rows.reduce((sum, s) => sum + (isPaid ? s.paid_amount : (s.balance ?? 0)), 0)
          return (
            <section key={stage.key} id={`stage-${stage.key}`}>
              <div className="section-header">
                <h2 className="section-title">
                  {stage.label} <span className="font-normal text-[var(--text-secondary)] tabular-nums">{rows.length}</span>
                </h2>
                <span className="text-right text-[15px] text-[var(--text-secondary)] tabular-nums">
                  {formatCurrency(total, business.currency)} {stage.detail}
                </span>
              </div>
              {rows.length === 0 ? (
                <p className="text-[15px] text-[var(--text-secondary)]">Ninguna por ahora.</p>
              ) : (
                <RowList>
                  {rows.slice(0, isPaid ? PAID_VISIBLE : undefined).map((s) => {
                    const client = clientMap.get(s.client_id)
                    const name = client?.name ?? 'Cliente eliminado'
                    const balance = formatCurrency(s.balance ?? 0, business.currency)
                    return (
                      <Row
                        key={s.id}
                        href={`/dashboard/sales/${s.id}`}
                        lead={<Initials name={name} className="size-11 text-sm" />}
                        title={name}
                        detail={
                          <>
                            <span className="block">
                              Venta #{s.sale_number}
                              {!isPaid && s.due_date && ` · ${stage.key === 'overdue' ? 'Venció' : 'Vence'} el ${formatDateNear(s.due_date)}`}
                            </span>
                            {!isPaid && (
                              <span className={`block font-bold tabular-nums ${stage.key === 'overdue' ? 'text-[var(--danger)]' : 'text-[var(--text)]'}`}>
                                {balance}
                              </span>
                            )}
                          </>
                        }
                        amount={isPaid ? formatCurrency(s.paid_amount, business.currency) : undefined}
                        action={
                          !isPaid && client?.phone ? (
                            <a
                              href={buildWhatsAppUrl(client.phone, `Hola ${name}, ¿cómo va el pago de tu saldo de ${balance}?`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Cobrarle a ${name} por WhatsApp`}
                              className="flex size-11 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)] hover:text-[var(--success)]"
                            >
                              <MessageCircle className="size-5" aria-hidden />
                            </a>
                          ) : undefined
                        }
                      />
                    )
                  })}
                </RowList>
              )}
              {isPaid && rows.length > PAID_VISIBLE && (
                <Link href="/dashboard/sales" className="section-link">
                  Ver todas en Ventas
                </Link>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
