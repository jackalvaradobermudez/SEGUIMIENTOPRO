import type { Metadata } from 'next'
import { RankCard, StatusCard } from '@/components/career/career-cards'
import { CareerForm } from '@/components/career/career-form'
import { MyUnitCard } from '@/components/unit/my-unit-card'
import { RankHistory } from '@/components/career/rank-history'
import { QuoteCard, QuoteShell } from '@/components/quotes/quote-shell'
import { PROGRAMS } from '@/lib/career'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getCareer } from '@/lib/supabase/get-career'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/time'

export const metadata: Metadata = { title: 'Perfil de consultora — SeguimientoPro' }

export default async function CareerPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const today = todayISO(business.timezone)
  const [career, { data: units }] = await Promise.all([
    getCareer(supabase, business.id, today),
    supabase.rpc('get_my_unit'),
  ])
  const unit = units?.[0]
  const profile = career?.profile

  return (
    <QuoteShell
      title="Perfil de consultora"
      subtitle="Tu compañía, tu rango y tu estatus de actividad"
      back={{ href: '/dashboard/settings', label: 'Configuración', confirmLeave: true }}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <QuoteCard>
          <CareerForm
            // Al guardar, el formulario toma lo guardado como nuevo punto de partida.
            key={JSON.stringify([profile, career?.rank])}
            today={today}
            defaultValues={{
              company: profile?.company ?? '',
              country: profile?.company_country ?? 'CO',
              rank: career?.rank?.rank ?? '',
              since: career?.rank?.since ?? '',
              joined_on: profile?.company_joined_on ?? '',
              last_active_order_on: profile?.last_active_order_on ?? '',
              active_order_points: profile?.active_order_points?.toString() ?? '',
              national_area: profile?.national_area ?? '',
              order_minimums: Object.fromEntries(
                PROGRAMS.flatMap((p) => p.discounts).map(({ percent }) => [
                  percent,
                  String((profile?.order_minimums as Record<string, number> | null)?.[percent] ?? ''),
                ]),
              ),
              circle_months: profile?.circle_months?.toString() ?? '',
              circle_until: profile?.circle_until ?? '',
            }}
          />
        </QuoteCard>
        {(career || unit) && (
          <div className="flex flex-col gap-6">
            {career?.failed && (
              <p className="text-sm text-[var(--text-secondary)]">
                No pudimos cargar todo tu perfil. Intenta de nuevo en unos minutos.
              </p>
            )}
            {career && <StatusCard career={career} />}
            {career && <RankCard career={career} />}
            {unit && <MyUnitCard leaderName={unit.leader_name} acceptedAt={unit.accepted_at} />}
            {career && career.history.length > 1 && <RankHistory history={career.history} />}
          </div>
        )}
      </div>
    </QuoteShell>
  )
}
