'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { forgetSaleDraft } from '@/components/forms/form-draft'
import { Button } from '@/components/ui/button'
import { Initials, Row, RowList } from '@/components/ui/kit'
import { formatUnits } from '@/lib/inventory'
import { removeSaleDraft, writeSaleDraft } from '@/lib/sale-drafts'
import { formatCurrency } from '@/lib/utils'
import type { DraftRow } from './drafts'

/** Ventas a medias: no descuentan existencias, no suman en los totales ni gastan número. */
export function DraftsList({
  drafts,
  businessId,
  currency,
  searching,
}: {
  drafts: DraftRow[]
  businessId: string
  currency: string
  searching: boolean
}) {
  const router = useRouter()
  const [removing, setRemoving] = useState<string | null>(null)

  async function remove({ id, draft }: DraftRow) {
    setRemoving(id)
    const removed = await removeSaleDraft(id).catch(() => false)
    setRemoving(null)
    if (!removed) {
      toast.error('No se pudo eliminar el borrador. Revisa tu conexión e intenta de nuevo.')
      return
    }
    forgetSaleDraft(businessId, id)
    router.refresh()
    toast('Borrador eliminado', {
      action: {
        label: 'Deshacer',
        onClick: async () => {
          if (await writeSaleDraft(businessId, draft).catch(() => false)) router.refresh()
          else toast.error('No se pudo recuperar el borrador.')
        },
      },
    })
  }

  if (drafts.length === 0) {
    return (
      <p className="py-6 text-center text-[var(--text-secondary)]">
        {searching
          ? 'No hay borradores que coincidan con tu búsqueda.'
          : 'No tienes ventas a medias. Las que dejes sin registrar quedarán aquí.'}
      </p>
    )
  }

  return (
    <RowList id="sale-drafts">
      {drafts.map((row) => (
        <Row
          key={row.id}
          href={`/dashboard/sales/new?borrador=${row.id}`}
          lead={<Initials name={row.clientName ?? '?'} className="size-11 text-sm" />}
          title={row.clientName ?? 'Sin cliente todavía'}
          detail={
            <>
              <span className="line-clamp-2">{row.products.length > 0 ? row.products.join(', ') : 'Sin productos todavía'}</span>
              <span className="block">
                {formatCurrency(row.total, currency)} · {row.units === 1 ? '1 unidad' : `${formatUnits(row.units)} unidades`}
              </span>
              <span className="block">Última edición: {row.editedAt}</span>
            </>
          }
          action={
            <Button
              variant="ghost"
              size="icon"
              disabled={removing === row.id}
              onClick={() => remove(row)}
              aria-label={`Eliminar el borrador de ${row.clientName ?? 'una venta sin cliente'}`}
            >
              <Trash2 />
            </Button>
          }
        />
      ))}
    </RowList>
  )
}
