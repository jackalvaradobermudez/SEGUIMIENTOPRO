import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, UsersRound } from 'lucide-react'
import { SummaryRow } from '@/components/quotes/quote-lines'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Progress } from '@/components/ui/progress'
import { AddMembers } from '@/components/unit/add-members'
import { UnitTable } from '@/components/unit/unit-table'
import { leadsUnit, monthEnd } from '@/lib/career'
import { formatPoints } from '@/lib/points'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getCareer } from '@/lib/supabase/get-career'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/time'
import { buildUnitRows, parseUnitMonth, summarizeUnit, unitHistoryStart } from '@/lib/unit'
import { formatDate } from '@/lib/utils'

export const metadata: Metadata = { title: 'Mi unidad — SeguimientoPro' }

const monthName = (month: string) => {
  const name = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01`))
  return name[0].toUpperCase() + name.slice(1)
}

export default async function UnitPage({ searchParams }: { searchParams: Promise<{ mes?: string | string[] }> }) {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const today = todayISO(business.timezone)
  const currentMonth = today.slice(0, 7)
  const month = parseUnitMonth((await searchParams).mes, today)
  const from = unitHistoryStart(month)

  const [career, members, activity] = await Promise.all([
    getCareer(supabase, business.id, today),
    supabase
      .from('unit_members')
      .select('id, name, joined_on, last_active_on, invite_token, months:unit_member_months(month, points)')
      .eq('business_id', business.id),
    supabase.rpc('get_unit_activity', { p_from: from }),
  ])

  if (members.error || activity.error) {
    return (
      <div className="dashboard-page">
        <h1 className="page-title">Mi unidad</h1>
        <p className="mt-4 text-sm text-[var(--text-secondary)]">No pudimos cargar tu unidad. Intenta de nuevo en unos minutos.</p>
      </div>
    )
  }

  if (!leadsUnit(career?.rank?.rank) && members.data.length === 0) {
    return (
      <div className="dashboard-page animate-fade-in">
        <h1 className="page-title">Mi unidad</h1>
        <div className="empty-placeholder mt-6">
          <UsersRound size={32} color="var(--text-subtle)" />
          <p>Esta vista es para Directoras y Futuras Directoras. Si es tu caso, escribe tu rango en tu perfil.</p>
          <Link href="/dashboard/career" className="placeholder-cta">
            Ir a mi perfil
          </Link>
        </div>
      </div>
    )
  }

  const program = career?.program ?? null
  const rows = buildUnitRows(members.data, activity.data, program, month, today)
  const ownPoints = (career?.orders ?? [])
    .filter((o) => o.order_date?.slice(0, 7) === month)
    .reduce((sum, o) => sum + Number(o.points), 0)
  const unit = summarizeUnit(rows, ownPoints)
  const goal = program?.unit
  const lastDay = monthEnd(`${month}-01`, 0)
  const isCurrent = month === currentMonth
  const previous = monthEnd(`${month}-01`, -1).slice(0, 7)
  const next = monthEnd(`${month}-01`, 1).slice(0, 7)

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Mi unidad</h1>
          <p className="page-subtitle">Los puntos de tu equipo y quién necesita tu ayuda antes de cerrar el mes</p>
        </div>
        <nav className="flex items-center gap-2 text-base" aria-label="Mes">
          <Link href={`/dashboard/unit?mes=${previous}`} className="flex size-11 items-center justify-center rounded-full bg-white border border-[var(--border)] hover:bg-slate-50" aria-label="Mes anterior">
            <ChevronLeft className="size-5" />
          </Link>
          <span className="min-w-36 text-center font-semibold" id="unit-month">
            {monthName(month)}
          </span>
          {isCurrent ? (
            <span className="flex size-11 items-center justify-center opacity-30">
              <ChevronRight className="size-5" />
            </span>
          ) : (
            <Link href={`/dashboard/unit?mes=${next}`} className="flex size-11 items-center justify-center rounded-full bg-white border border-[var(--border)] hover:bg-slate-50" aria-label="Mes siguiente">
              <ChevronRight className="size-5" />
            </Link>
          )}
        </nav>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <QuoteCard title="Puntos de la unidad" id="unit-points">
          <p className="font-display text-3xl font-bold tabular-nums">{formatPoints(unit.points)}</p>
          {goal && (
            <>
              <Progress value={Math.min((unit.points / goal.points) * 100, 100)} aria-label="Avance de puntos" />
              <p>
                {unit.points >= goal.points
                  ? `Llegaste a los ${formatPoints(goal.points)} del mes.`
                  : `${isCurrent ? 'Faltan' : 'Faltaron'} ${formatPoints(goal.points - unit.points)} para ${formatPoints(goal.points)}.`}
              </p>
            </>
          )}
          <SummaryRow label="Incluye tus pedidos" value={`${formatPoints(ownPoints)} puntos`} />
        </QuoteCard>
        {goal && (
          <QuoteCard title="Integrantes activas" id="unit-active">
            <p className="font-display text-3xl font-bold tabular-nums">
              {unit.active} <span className="text-base font-medium text-[var(--text-secondary)]">de {rows.length}</span>
            </p>
            <Progress value={Math.min((unit.active / goal.activeMembers) * 100, 100)} aria-label="Avance de integrantes activas" />
            <p>
              {unit.active >= goal.activeMembers
                ? `Cumples las ${goal.activeMembers} que pide el rango de Directora.`
                : `${isCurrent ? 'Faltan' : 'Faltaron'} ${goal.activeMembers - unit.active} para las ${goal.activeMembers} que pide el rango de Directora.`}
            </p>
          </QuoteCard>
        )}
        {program && (
          <QuoteCard title={isCurrent ? 'Por bajar de estatus' : 'Bajaron de estatus'} id="unit-risk">
            <p className="font-display text-3xl font-bold tabular-nums">{unit.atRisk}</p>
            <p>
              {unit.atRisk === 0
                ? 'Ninguna, según los datos que tienes.'
                : isCurrent
                  ? `Necesitan ${formatPoints(program.activeOrderPoints)} puntos en pedidos antes del ${formatDate(lastDay)}.`
                  : `No llegaron a ${formatPoints(program.activeOrderPoints)} puntos al ${formatDate(lastDay)}.`}
            </p>
            {unit.withoutData > 0 && (
              <p className="text-[var(--text-secondary)]">
                {unit.withoutData === 1 ? '1 integrante no tiene' : `${unit.withoutData} integrantes no tienen`} puntos escritos este mes.
              </p>
            )}
          </QuoteCard>
        )}
      </div>

      {/* La clave vuelve a llenar los puntos al cambiar de mes o al guardar. */}
      {rows.length > 0 && (
        <UnitTable
          key={`${month}:${rows.map((r) => `${r.id}${r.points}${r.source}`).join()}`}
          rows={rows}
          month={month}
          today={today}
          leaderName={business.name}
        />
      )}
      <AddMembers isFirst={rows.length === 0} />

      <p className="mt-6 text-xs text-[var(--text-secondary)]">
        Los puntos y el estatus se calculan con lo que se registra aquí. Los oficiales son los que muestra tu compañía.
      </p>
    </div>
  )
}
