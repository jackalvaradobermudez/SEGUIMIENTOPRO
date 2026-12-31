'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { leaveUnitAction } from '@/app/dashboard/unit/actions'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { NEVER_SHARED, SHARED_WITH_LEADER } from '@/lib/unit'
import { formatDate } from '@/lib/utils'

/** Lo que ve la consultora: con quién comparte, qué comparte y cómo dejar de hacerlo. */
export function MyUnitCard({ leaderName, acceptedAt }: { leaderName: string; acceptedAt: string }) {
  const [saving, startSaving] = useTransition()

  function handleLeave() {
    if (!window.confirm(`¿Dejar de compartir tu actividad con ${leaderName}? Dejará de verla de inmediato.`)) return
    startSaving(async () => {
      const result = await leaveUnitAction()
      if (result.error) toast.error(result.error)
      else toast.success('Ya no compartes tu actividad')
    })
  }

  return (
    <QuoteCard title="Compartes tu actividad" id="my-unit-card">
      <p>
        <span className="font-semibold">{leaderName}</span> puede ver desde el {formatDate(acceptedAt)}:
      </p>
      <ul className="list-disc pl-5">
        {SHARED_WITH_LEADER.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p className="text-[var(--text-secondary)]">{NEVER_SHARED}</p>
      <Button type="button" variant="outline" className="self-start" onClick={handleLeave} disabled={saving} id="leave-unit">
        {saving ? 'Guardando...' : 'Dejar de compartir'}
      </Button>
    </QuoteCard>
  )
}
