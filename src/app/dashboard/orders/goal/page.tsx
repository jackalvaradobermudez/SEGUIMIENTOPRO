import type { Metadata } from 'next'
import { PeriodForm } from '@/components/orders/period-form'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { calendarQuarterStart, quarterEnd, REFERENCE_LEVELS } from '@/lib/points'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getCareer } from '@/lib/supabase/get-career'
import { getQuarters } from '@/lib/supabase/get-quarter'
import { createClient } from '@/lib/supabase/server'
import { addDaysISO, todayISO } from '@/lib/time'

export const metadata: Metadata = { title: 'Meta del trimestre — SeguimientoPro' }

export default async function GoalPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const today = todayISO(business.timezone)
  const [{ quarters, current }, career] = await Promise.all([
    getQuarters(supabase, business.id, today),
    getCareer(supabase, business.id, today),
  ])

  const latest = quarters[0]
  // Se edita el trimestre en curso o el que está por empezar. Si el último ya terminó, se crea el siguiente.
  const editing = current ?? (latest && latest.startsOn > today ? latest : null)
  const source = editing ?? latest
  // Con un programa conocido se propone el trimestre calendario; sin él, las fechas quedan vacías.
  const nextStart = latest ? addDaysISO(latest.endsOn, 1) : career?.program ? calendarQuarterStart(today) : ''
  const levels = source?.levels.length ? source.levels : REFERENCE_LEVELS

  return (
    <QuoteShell
      title="Meta del trimestre"
      subtitle={!editing && latest ? 'Prepara el siguiente trimestre' : undefined}
      back={{ href: '/dashboard/orders', label: 'Pedidos' }}
    >
      <PeriodForm
        periodId={editing?.id ?? null}
        defaultValues={{
          starts_on: editing?.startsOn ?? nextStart,
          ends_on: editing?.endsOn ?? (nextStart && quarterEnd(nextStart)),
          levels,
          goal: Math.max(levels.findIndex((l) => l.points === source?.goal), 0),
          is_confirmed: editing?.isConfirmed ?? false,
        }}
      />
    </QuoteShell>
  )
}
