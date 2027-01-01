'use client'

import { useState } from 'react'
import { CollectionActionForm } from '@/components/forms/collection-action-form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Initials, Row, RowList, SectionTitle } from '@/components/ui/kit'
import { formatCurrency } from '@/lib/utils'

type Debt = { saleId: string; clientId: string; clientName: string; balance: number }

export interface FocusData {
  broken: Debt[]
  overdue: Debt[]
  dueToday: Debt[]
}

const VISIBLE = 4

/** A quién cobrarle hoy, sin repetir una venta que cumple dos condiciones. */
export function CollectionFocus({ data, currency, today }: { data: FocusData; currency: string; today: string }) {
  const [open, setOpen] = useState<Debt | null>(null)

  const bySale = new Map<string, Debt & { reason: string; late: boolean }>()
  const add = (debts: Debt[], reason: string, late: boolean) => {
    for (const debt of debts) if (!bySale.has(debt.saleId)) bySale.set(debt.saleId, { ...debt, reason, late })
  }
  add(data.broken, 'Prometió pagar y no cumplió', true)
  add(data.dueToday, 'Vence hoy', false)
  add(data.overdue, 'Pago vencido', true)
  const items = [...bySale.values()]

  if (items.length === 0) return null

  return (
    <section id="collection-focus">
      <SectionTitle href="/dashboard/collections" linkLabel="Ver cobros" id="dash-see-all-collections">
        Para cobrar hoy
      </SectionTitle>
      <RowList>
        {items.slice(0, VISIBLE).map((item) => (
          <Row
            key={item.saleId}
            href={`/dashboard/sales/${item.saleId}`}
            lead={<Initials name={item.clientName} className="size-11 text-sm" />}
            title={item.clientName}
            detail={
              <>
                {item.reason}
                <span className={`block font-bold tabular-nums ${item.late ? 'text-[var(--danger)]' : 'text-[var(--text)]'}`}>
                  {formatCurrency(item.balance, currency)}
                </span>
              </>
            }
            action={
              <Button
                variant="outline"
                onClick={() => setOpen(item)}
                id={`focus-action-${item.saleId}`}
                aria-label={`Anotar el cobro a ${item.clientName}`}
              >
                Anotar
              </Button>
            }
          />
        ))}
      </RowList>

      <Dialog open={!!open} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Qué pasó con este cobro?</DialogTitle>
            <DialogDescription>
              {open && `${open.clientName} debe ${formatCurrency(open.balance, currency)}`}
            </DialogDescription>
          </DialogHeader>
          {open && (
            <CollectionActionForm saleId={open.saleId} clientId={open.clientId} today={today} onSuccess={() => setOpen(null)} />
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
