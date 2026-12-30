'use client'

import { useState } from 'react'
import Link from 'next/link'
import { PreviousBalanceDialog } from '@/components/clients/previous-balance-dialog'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/utils'

export function PreviousBalanceCard({
  client,
  pending,
  note,
  currency,
}: {
  client: { id: string; name: string }
  pending: number
  note: string | null
  currency: string
}) {
  const [open, setOpen] = useState(false)

  return (
    <section
      id="client-previous-balance"
      className="mb-8 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 text-sm"
    >
      <h2 className="text-base font-bold">Saldo anterior</h2>
      {pending > 0 ? (
        <>
          <p className="mt-1 font-display text-2xl font-bold">{formatCurrency(pending, currency)}</p>
          {note && <p className="mt-1 text-muted-foreground">{note}</p>}
          <p className="mt-1 text-muted-foreground">
            Todavía no tiene fecha de cobro. Súmalo a un pedido nuevo o ponlo en cuotas para que entre en tus recordatorios.
          </p>
        </>
      ) : (
        <p className="mt-1 text-muted-foreground">
          ¿Te debía algo antes de usar el sistema? Regístralo para sumarlo a su próximo pedido o ponerlo en cuotas.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {pending > 0 && (
          <>
            <Button
              nativeButton={false}
              render={<Link href={`/dashboard/sales/new?client_id=${client.id}`} id="previous-balance-new-sale" />}
            >
              Sumar a un pedido nuevo
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <Link
                  href={`/dashboard/sales/new?client_id=${client.id}&solo_saldo=1`}
                  id="previous-balance-only"
                />
              }
            >
              Poner solo el saldo en cuotas
            </Button>
          </>
        )}
        <Button variant="outline" onClick={() => setOpen(true)} id="edit-previous-balance">
          {pending > 0 ? 'Corregir' : 'Registrar saldo anterior'}
        </Button>
      </div>
      <PreviousBalanceDialog client={client} pending={pending} note={note} open={open} onOpenChange={setOpen} />
    </section>
  )
}
