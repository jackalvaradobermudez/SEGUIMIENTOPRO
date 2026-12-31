import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getEffectiveSaleStatus } from '@/lib/sale-status'
import { todayISO } from '@/lib/time'
import { formatCurrency, formatDate, buildWhatsAppUrl } from '@/lib/utils'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Cobros por etapa — SeguimientoPro' }

const COLUMNS = [
  { key: 'pending', label: 'Pendiente', top: 'border-t-blue-400', badge: 'bg-blue-100 text-blue-700' },
  { key: 'partial', label: 'Parcial', top: 'border-t-amber-400', badge: 'bg-amber-100 text-amber-700' },
  { key: 'overdue', label: 'Vencida', top: 'border-t-red-400', badge: 'bg-red-100 text-red-700' },
  { key: 'paid', label: 'Pagada', top: 'border-t-emerald-400', badge: 'bg-emerald-100 text-emerald-700' },
] as const

type SaleRow = {
  id: string
  sale_number: number
  due_date: string | null
  balance: number | null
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

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cobros por etapa</h1>
          <p className="page-subtitle">Tus ventas y cobros por etapa</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const rows = groups[col.key] ?? []
          const total = rows.reduce((acc, s) => acc + (s.balance ?? 0), 0)
          return (
            <div key={col.key} className={`flex flex-col rounded-2xl border border-slate-200 border-t-4 ${col.top} bg-slate-50/60 p-3`}>
              <div className="mb-2 flex items-center justify-between px-1">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${col.badge}`}>{col.label}</span>
                <span className="text-xs font-semibold text-[var(--text-secondary)]">{rows.length}</span>
              </div>
              <p className="mb-3 px-1 text-xs text-[var(--text-secondary)]">
                {formatCurrency(total, business.currency)} por cobrar
              </p>

              <div className="flex flex-col gap-2">
                {rows.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[var(--text-muted)]">Sin ventas</p>
                ) : (
                  rows.map((s) => {
                    const client = clientMap.get(s.client_id)
                    const name = client?.name ?? 'Cliente eliminado'
                    const phone = client?.phone ?? ''
                    const wa = phone
                      ? buildWhatsAppUrl(phone, `Hola ${name}, ¿cómo va el pago de tu saldo de ${formatCurrency(s.balance ?? 0, business.currency)}?`)
                      : null
                    return (
                      <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-shadow hover:shadow-md">
                        <Link href={`/dashboard/sales/${s.id}`} className="block">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{name}</p>
                          <p className="text-xs text-[var(--text-secondary)]">#{s.sale_number}</p>
                          <p className="mt-2 text-sm font-bold tabular-nums text-[var(--text-primary)]">
                            {formatCurrency(s.balance ?? 0, business.currency)}
                          </p>
                          {s.due_date && (
                            <p className="text-xs text-[var(--text-secondary)]">Vence {formatDate(s.due_date)}</p>
                          )}
                        </Link>
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline"
                          >
                            <MessageCircle size={12} /> Cobrar por WhatsApp
                          </a>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
