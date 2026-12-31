import Link from 'next/link'
import { SummaryRow } from '@/components/quotes/quote-lines'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { formatPoints, type Quarter } from '@/lib/points'
import { formatDate } from '@/lib/utils'

export const GOAL_PATH = '/dashboard/orders/goal'

export function daysLabel(days: number) {
  if (days === 0) return 'Termina hoy'
  return days === 1 ? 'Queda 1 día' : `Quedan ${days} días`
}

export function paceLabel({ missing, goalName, perWeek, daysLeft }: Quarter) {
  if (missing === 0) return `¡Llegaste a ${goalName}!`
  const base = `Te faltan ${formatPoints(missing)} puntos para ${goalName}`
  if (perWeek != null) return `${base}: unos ${formatPoints(perWeek)} por semana.`
  return `${base}${daysLeft === 0 ? ' y el trimestre termina hoy' : ''}.`
}

/** Meta del trimestre en curso, o la invitación a definir la siguiente. */
export function QuarterCard({ current, latest }: { current: Quarter | null; latest: Quarter | null }) {
  if (!current) {
    return (
      <QuoteCard title="Tu trimestre" id="quarter-card">
        {latest && (
          <p>
            {latest.daysLeft < 0
              ? `El trimestre terminó el ${formatDate(latest.endsOn)} con ${formatPoints(latest.total)} puntos.`
              : `Tu próximo trimestre empieza el ${formatDate(latest.startsOn)}.`}
          </p>
        )}
        {(!latest || latest.daysLeft < 0) && (
          <p className="text-[var(--text-secondary)]">
            Escribe las fechas y los niveles de tu programa para ver cuántos puntos te faltan.
          </p>
        )}
        <Link href={GOAL_PATH} className="text-primary" id="set-goal-link">
          {!latest ? 'Definir mi meta' : latest.daysLeft < 0 ? 'Definir el siguiente trimestre' : 'Editar fechas y meta'}
        </Link>
      </QuoteCard>
    )
  }

  return (
    <QuoteCard id="quarter-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Tu trimestre</h2>
        <span className="text-[var(--text-secondary)]">{daysLabel(current.daysLeft)}</span>
      </div>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-3xl font-bold tabular-nums">{formatPoints(current.total)}</span>
        <span className="text-[var(--text-secondary)]">de {formatPoints(current.goal)} puntos</span>
      </p>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-label="Avance de la meta del trimestre"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(current.percent)}
      >
        <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--rosa),var(--coral))]" style={{ width: `${current.percent}%` }} />
      </div>
      <p className="font-medium">{paceLabel(current)}</p>
      {current.missing > 0 && current.reached && <p>Ya alcanzaste {current.reached}.</p>}
      {current.pending > 0 && <SummaryRow label="En pedidos por recibir" value={`+${formatPoints(current.pending)}`} />}
      {current.adjusted !== 0 && <SummaryRow label="Sumados a mano" value={formatPoints(current.adjusted)} />}
      <p className="text-xs text-[var(--text-secondary)]">
        Cuentan los pedidos recibidos, no las ventas a clientes.
      </p>
      {!current.isConfirmed && (
        <p className="rounded-xl bg-[var(--warning-soft)] p-3">
          Fechas y niveles sin confirmar. Compáralos con el folleto vigente de tu compañía.
        </p>
      )}
      <Link href={GOAL_PATH} className="text-primary" id="edit-goal-link">
        {current.isConfirmed ? 'Editar fechas y meta' : 'Revisar fechas y niveles'}
      </Link>
    </QuoteCard>
  )
}

/** Puntos pedidos frente a vendidos: avisa si se está acumulando producto. */
export function MovementCard({ quarter }: { quarter: Quarter }) {
  return (
    <QuoteCard title="Producto en movimiento" id="movement-card">
      <SummaryRow label="Puntos pedidos" value={formatPoints(quarter.ordered)} />
      <SummaryRow label="Puntos vendidos a clientes" value={formatPoints(quarter.sold)} />
      {quarter.unsold > 0 && (
        <>
          <div className="border-t border-[var(--border)] pt-3">
            <SummaryRow label="Puntos por vender" value={formatPoints(quarter.unsold)} />
          </div>
          <p className="text-[var(--text-secondary)]">Revisa lo que ya tienes en casa antes de volver a pedir.</p>
        </>
      )}
      {quarter.soldItemsWithoutPoints > 0 && (
        <p className="text-xs text-[var(--text-secondary)]">
          {quarter.soldItemsWithoutPoints === 1
            ? '1 línea vendida no tenía puntos y no está incluida.'
            : `${quarter.soldItemsWithoutPoints} líneas vendidas no tenían puntos y no están incluidas.`}
        </p>
      )}
    </QuoteCard>
  )
}
