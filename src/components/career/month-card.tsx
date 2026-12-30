import Link from 'next/link'
import { SummaryRow } from '@/components/quotes/quote-lines'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { amountsByMonth, discountProgress } from '@/lib/monthly'
import { formatPoints } from '@/lib/points'
import type { Career } from '@/lib/supabase/get-career'
import { formatCurrency } from '@/lib/utils'

const monthsLabel = (months: number) => (months === 1 ? '1 mes' : `${months} meses seguidos`)

/** Metas que se reinician cada mes: descuento, meses seguidos y premios por puntos. */
export function MonthCard({ career, currency }: { career: Career; currency: string }) {
  const { program, month, tiers, pointsThisMonth } = career
  if (!program || !month) return null

  const money = (value: number) => formatCurrency(value, currency)
  const { circle, prizes } = month
  const amount = amountsByMonth(career.orders)[month.today.slice(0, 7)] ?? 0
  const { reached, next, missing } = discountProgress(tiers, amount)
  const firstMissing = tiers.length > 0 ? Math.max(tiers[0].minAmount - amount, 0) : 0

  return (
    <QuoteCard title="Metas de este mes" id="month-card">
      {circle && (
        <>
          <div className="flex flex-col gap-1">
            <SummaryRow label="Pedido este mes" value={money(amount)} />
            <p className="font-medium">
              {reached && `Alcanzaste el ${reached.percent} %. `}
              {next && `Te faltan ${money(missing)} para el ${next.percent} %.`}
            </p>
          </div>
          <div className="flex flex-col gap-1 border-t border-[var(--border)] pt-3" id="circle-progress">
            <SummaryRow label={program.circle.name} value={circle.months > 0 ? monthsLabel(circle.months) : 'Sin meses aún'} />
            <p>
              {circle.currentDone
                ? 'Este mes ya cuenta. '
                : circle.months > 0
                  ? `Completa ${money(firstMissing)} antes de fin de mes para no perder tus meses seguidos. `
                  : `Completa ${money(firstMissing)} este mes para empezar. `}
              {circle.nextPrize && `Próximo premio: mes ${circle.nextPrize}.`}
            </p>
            {circle.months < program.circle.memberFrom && (
              <p className="text-[var(--text-secondary)]">Entras al programa al completar {program.circle.memberFrom} meses seguidos.</p>
            )}
          </div>
        </>
      )}
      <div className={`flex flex-col gap-1 ${circle ? 'border-t border-[var(--border)] pt-3' : ''}`}>
        <SummaryRow label={program.monthlyPrize.name} value={`${formatPoints(pointsThisMonth)} puntos`} />
        <p>
          {prizes.won > 0 && `Ya sumas para ${prizes.won === 1 ? '1 premio' : `${prizes.won} premios`}. `}
          Te faltan {formatPoints(prizes.missing)} puntos para {prizes.won > 0 ? 'el siguiente' : 'tu primer premio'}.
        </p>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        Se suman todos los pedidos con fecha de este mes. Los inicios calificados y las excepciones no se incluyen.{' '}
        <Link href="/dashboard/career" className="text-primary">
          Ajustar montos y meses
        </Link>
      </p>
    </QuoteCard>
  )
}
