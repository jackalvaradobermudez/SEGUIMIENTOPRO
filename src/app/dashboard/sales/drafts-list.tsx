'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { forgetSaleDraft } from '@/components/forms/form-draft'
import { formatUnits } from '@/lib/inventory'
import { removeSaleDraft, writeSaleDraft } from '@/lib/sale-drafts'
import { formatCurrency } from '@/lib/utils'
import type { DraftRow } from './drafts'

const ACTION =
  'inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[13px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-slate-100 hover:text-[var(--brand-700)] disabled:opacity-50'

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
      <p className="px-5 py-8 text-center text-sm text-[var(--text-secondary)]">
        {searching
          ? 'No hay borradores que coincidan con tu búsqueda.'
          : 'No tienes ventas a medias. Las que dejes sin registrar quedarán aquí.'}
      </p>
    )
  }

  return (
    <ul id="sale-drafts">
      {drafts.map((row) => (
        <li
          key={row.id}
          className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-slate-100 px-5 py-4 first:border-t-0"
        >
          <div className="min-w-0 flex-1 basis-60">
            <p className="font-semibold text-[var(--text-primary)]">{row.clientName ?? 'Sin cliente todavía'}</p>
            <p className="line-clamp-2 text-[13px] text-[var(--text-secondary)]">
              {row.products.length > 0 ? row.products.join(', ') : 'Sin productos todavía'}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">Última edición: {row.editedAt}</p>
          </div>
          <div className="text-sm tabular-nums sm:text-right">
            <p className="font-semibold text-[var(--text-primary)]">{formatCurrency(row.total, currency)}</p>
            <p className="text-[13px] text-[var(--text-secondary)]">
              {row.units === 1 ? '1 unidad' : `${formatUnits(row.units)} unidades`}
            </p>
          </div>
          <div className="flex gap-2">
            <Link href={`/dashboard/sales/new?borrador=${row.id}`} className={ACTION}>
              <Pencil size={15} />
              Continuar
            </Link>
            <button type="button" className={ACTION} disabled={removing === row.id} onClick={() => remove(row)}>
              <Trash2 size={15} />
              Eliminar
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}
