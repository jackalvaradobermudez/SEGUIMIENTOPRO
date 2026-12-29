'use client'

import { useTransition } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { deleteRankAction } from '@/app/dashboard/career/actions'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import type { RankEntry } from '@/lib/career'
import { formatDate } from '@/lib/utils'

export function RankHistory({ history }: { history: RankEntry[] }) {
  const [deleting, startDeleting] = useTransition()

  function handleDelete(entry: RankEntry) {
    if (!window.confirm(`¿Quitar "${entry.rank}" de tu historial?`)) return
    startDeleting(async () => {
      const result = await deleteRankAction(entry.id)
      if (result.error) toast.error(result.error)
    })
  }

  return (
    <QuoteCard title="Historial de rangos" id="rank-history">
      <ul className="flex flex-col divide-y divide-[var(--border)]">
        {history.map((entry) => (
          <li key={entry.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block break-words">{entry.rank}</span>
              <span className="text-xs text-[var(--text-secondary)]">Desde el {formatDate(entry.since)}</span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => handleDelete(entry)}
              disabled={deleting}
              aria-label={`Quitar ${entry.rank}`}
            >
              <X className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
    </QuoteCard>
  )
}
