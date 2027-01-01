'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { MessageCircle, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FilterChips } from '@/components/products/filter-chips'
import { Initials, SearchField, SectionTitle } from '@/components/ui/kit'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { CollectionActionForm } from '@/components/forms/collection-action-form'
import { CollectionResultBadge } from '@/components/shared/collection-result-badge'
import { AGING_BUCKETS } from '@/lib/constants'
import { formatCurrency, formatDate, buildWhatsAppUrl, interpolateTemplate } from '@/lib/utils'
import type { Database } from '@/types/database'

type AgingRow = Database['public']['Views']['v_aging_report']['Row']

type ClientGroup = {
  clientId: string
  clientName: string
  clientPhone: string | null
  totalPending: number
  sales: AgingRow[]
}

function groupByClient(rows: AgingRow[]): ClientGroup[] {
  const map = new Map<string, ClientGroup>()
  for (const row of rows) {
    // Las views de Supabase marcan todas las columnas nullable;
    // client_id, client_name y balance siempre tienen valor según el schema
    const clientId = row.client_id ?? ''
    const group = map.get(clientId) ?? {
      clientId,
      clientName: row.client_name ?? '',
      clientPhone: row.client_phone,
      totalPending: 0,
      sales: [],
    }
    group.totalPending += row.balance ?? 0
    group.sales.push(row)
    map.set(clientId, group)
  }
  return Array.from(map.values()).sort((a, b) => b.totalPending - a.totalPending)
}

export function AgingTable({
  rows,
  currency,
  today,
  templates,
}: {
  rows: AgingRow[]
  currency: string
  today: string
  templates: Record<string, string>
}) {
  const [search, setSearch] = useState('')
  const [onlyOverdue, setOnlyOverdue] = useState(false)
  const [collectionSaleId, setCollectionSaleId] = useState<string | null>(null)
  const [collectionClientId, setCollectionClientId] = useState<string>('')

  const groups = useMemo(() => {
    let filtered = rows
    if (onlyOverdue) {
      filtered = filtered.filter((r) => r.aging_bucket !== 'current')
    }
    return groupByClient(filtered)
  }, [rows, onlyOverdue])

  const filteredGroups = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return groups
    return groups.filter(
      (g) =>
        g.clientName.toLowerCase().includes(term),
    )
  }, [groups, search])

  return (
    <div>
      <SectionTitle>Quién te debe</SectionTitle>

      <div className="mb-4 flex flex-col gap-3">
        <SearchField id="aging-search" label="Buscar cliente" placeholder="Busca por nombre" value={search} onChange={setSearch} />
        <FilterChips
          label="Vencimiento"
          options={[
            { value: 'all', label: 'Todos' },
            { value: 'overdue', label: 'Solo lo vencido' },
          ]}
          value={onlyOverdue ? 'overdue' : 'all'}
          onChange={(value) => setOnlyOverdue(value === 'overdue')}
        />
      </div>

      {filteredGroups.length === 0 ? (
        <p className="py-6 text-center text-[var(--text-secondary)]">
          {search.trim() ? 'Ningún cliente coincide. Prueba con otra palabra.' : 'Nadie tiene pagos vencidos.'}
        </p>
      ) : (
        <Accordion className="divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-white">
          {filteredGroups.map((group) => (
            <AccordionItem key={group.clientId} value={group.clientId} className="border-0!">
              <AccordionTrigger className="items-center gap-3 px-4 py-3 hover:bg-slate-50 hover:no-underline sm:px-5">
                <Initials name={group.clientName} className="size-11 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-base font-semibold">{group.clientName}</span>
                  <span className="block text-sm font-normal text-[var(--text-secondary)]">
                    {group.sales.length === 1 ? '1 pago pendiente' : `${group.sales.length} pagos pendientes`}
                  </span>
                </span>
                <span className="shrink-0 text-base font-bold tabular-nums">{formatCurrency(group.totalPending, currency)}</span>
              </AccordionTrigger>
              <AccordionContent className="flex flex-col gap-3 px-4 pb-4 sm:px-5">
                {group.sales.map((sale) => {
                  // aging_bucket siempre tiene valor en la view; fallback a 'current' por TS
                  const bucketKey = (sale.aging_bucket ?? 'current') as keyof typeof AGING_BUCKETS
                  return (
                    <div
                      key={`${sale.sale_id}-${sale.installment_number ?? 0}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface-2)] p-4 text-[15px]"
                    >
                      <div className="min-w-0">
                        <Link href={`/dashboard/sales/${sale.sale_id}`} className="font-semibold text-primary">
                          Venta #{sale.sale_number}
                        </Link>
                        {sale.installment_number && ` · Cuota ${sale.installment_number} de ${sale.installment_count}`}
                        <p>
                          <span className="font-bold tabular-nums">{formatCurrency(sale.balance ?? 0, currency)}</span>
                          <span className={bucketKey === 'current' ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                            {' '}
                            {bucketKey === 'current' ? 'al día' : `venció hace ${AGING_BUCKETS[bucketKey].label.toLowerCase()}`}
                          </span>
                        </p>
                        {sale.last_collection_date && (
                          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
                            Le cobraste el {formatDate(sale.last_collection_date)}
                            {sale.last_collection_result && <CollectionResultBadge result={sale.last_collection_result} />}
                          </p>
                        )}
                      </div>
                      <Button
                        variant="outline"
                        onClick={() => {
                          // sale_id y client_id siempre tienen valor en la view
                          setCollectionClientId(sale.client_id ?? '')
                          setCollectionSaleId(sale.sale_id ?? null)
                        }}
                        id={`aging-register-action-${sale.sale_id}`}
                      >
                        <Plus />
                        Anotar cobro
                      </Button>
                    </div>
                  )
                })}
                {group.clientPhone && (
                  <a
                    href={buildWhatsAppUrl(
                      group.clientPhone,
                      interpolateTemplate(templates.reminder_overdue ?? '', {
                        nombre: group.clientName,
                        monto: formatCurrency(group.totalPending, currency),
                        saldo_total: formatCurrency(group.totalPending, currency),
                      }),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="quick-link no-underline! sm:self-start"
                  >
                    <MessageCircle size={18} />
                    Escribirle por WhatsApp
                  </a>
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}

      <Dialog open={!!collectionSaleId} onOpenChange={(open) => !open && setCollectionSaleId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Qué pasó con este cobro?</DialogTitle>
            <DialogDescription>Queda en el historial de la venta</DialogDescription>
          </DialogHeader>
          {collectionSaleId && (
            <CollectionActionForm
              saleId={collectionSaleId}
              clientId={collectionClientId}
              today={today}
              onSuccess={() => setCollectionSaleId(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
