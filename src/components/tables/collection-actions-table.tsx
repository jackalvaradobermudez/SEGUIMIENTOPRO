'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Trash2, Phone, MessageCircle, MessageSquare, MapPin, Mail, MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Row, RowList } from '@/components/ui/kit'
import { CollectionResultBadge } from '@/components/shared/collection-result-badge'
import { deleteCollectionActionAction } from '@/app/dashboard/sales/[id]/collection-actions'
import { COLLECTION_TYPES, type CollectionTypeKey } from '@/lib/constants'
import { formatDate, formatCurrency } from '@/lib/utils'
import type { Database } from '@/types/database'

type CollectionActionRow = Database['public']['Tables']['collection_actions']['Row']

const TYPE_ICON_MAP: Record<string, typeof Phone> = {
  call: Phone,
  whatsapp: MessageCircle,
  sms: MessageSquare,
  visit: MapPin,
  email: Mail,
  other: MoreHorizontal,
}

export function CollectionActionsTable({
  saleId,
  actions,
  currency,
}: {
  saleId: string
  actions: CollectionActionRow[]
  currency: string
}) {
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function handleDelete(actionId: string) {
    setDeletingId(actionId)
    const result = await deleteCollectionActionAction(saleId, actionId)
    if (result?.error) {
      toast.error(result.error)
    } else {
      toast.success('Cobro eliminado')
    }
    setDeletingId(null)
  }

  if (actions.length === 0) {
    return (
      <p className="text-[15px] text-[var(--text-secondary)]">Cuando llames, escribas o visites, anótalo aquí para no perder el hilo.</p>
    )
  }

  return (
    <RowList id="sale-collection-actions">
      {actions.map((action) => {
        const Icon = TYPE_ICON_MAP[action.action_type] ?? MoreHorizontal
        return (
          <Row
            key={action.id}
            lead={
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-plum">
                <Icon className="size-5" aria-hidden />
              </span>
            }
            title={COLLECTION_TYPES[action.action_type as CollectionTypeKey]?.label ?? 'Otro medio'}
            detail={
              <>
                <span className="flex flex-wrap items-center gap-2">
                  {formatDate(action.action_date)}
                  {action.result && <CollectionResultBadge result={action.result} />}
                </span>
                {action.promised_date && (
                  <span className="mt-1 block">
                    Prometió pagar {action.promised_amount != null && `${formatCurrency(action.promised_amount, currency)} `}el{' '}
                    {formatDate(action.promised_date)}
                  </span>
                )}
                {action.notes && <span className="mt-1 block">{action.notes}</span>}
              </>
            }
            action={
              <Button
                variant="ghost"
                size="icon"
                disabled={deletingId === action.id}
                onClick={() => handleDelete(action.id)}
                aria-label={`Eliminar el cobro del ${formatDate(action.action_date)}`}
              >
                <Trash2 />
              </Button>
            }
          />
        )
      })}
    </RowList>
  )
}
