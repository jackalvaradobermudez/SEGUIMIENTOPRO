import Link from 'next/link'
import { formatPoints, type Quarter } from '@/lib/points'
import { daysLabel, GOAL_PATH, paceLabel } from '@/components/orders/quarter-card'

/** La meta del trimestre, lo primero que se ve en Inicio. */
export function GoalBanner({ current }: { current: Quarter }) {
  const done = current.missing === 0
  return (
    <section
      id="goal-banner"
      className={`mb-8 rounded-[var(--radius-lg)] p-6 text-white md:p-8 ${
        done ? 'bg-[linear-gradient(100deg,#9A2259,#BE3171)]' : 'bg-plum'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-base font-semibold">Tu meta del trimestre</h2>
        <span className="text-sm text-white/90">{daysLabel(current.daysLeft)}</span>
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
        <span className="text-4xl font-bold tracking-tight tabular-nums">{formatPoints(current.total)}</span>
        <span className="text-white/90">de {formatPoints(current.goal)} puntos</span>
      </p>
      <div
        className="mt-4 h-3 overflow-hidden rounded-full bg-white/20"
        role="progressbar"
        aria-label="Avance de la meta del trimestre"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(current.percent)}
      >
        <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--rosa),var(--coral))]" style={{ width: `${current.percent}%` }} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
        <p className="font-medium">{paceLabel(current)}</p>
        <Link href={GOAL_PATH} className="font-semibold text-white underline underline-offset-4 hover:text-white">
          Ver mi meta
        </Link>
      </div>
    </section>
  )
}
