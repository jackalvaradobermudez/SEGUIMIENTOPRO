import Link from 'next/link'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { SummaryRow } from '@/components/quotes/quote-lines'
import type { ActivityStatus } from '@/lib/career'
import { formatPoints } from '@/lib/points'
import type { Career } from '@/lib/supabase/get-career'
import { formatDate } from '@/lib/utils'

/** La letra del estatus, como la explica la compañía. */
const LETTER_LABELS: Record<string, string> = {
  N: 'Consultora nueva',
  A: 'Activa',
  P: 'En prueba',
  T: '6 meses o más sin pedido',
}

function statusLabel(status: ActivityStatus) {
  if ('code' in status) return LETTER_LABELS[status.code[0]]
  return status.kind === 'deactivated' ? 'Número desactivado' : 'Sin datos suficientes'
}

function statusMessage(status: ActivityStatus, points: string) {
  if (status.kind === 'unknown') {
    return `Registra tus pedidos del último mes en que llegaste a ${points} puntos, o escribe la fecha en tu perfil.`
  }
  if (!('code' in status)) {
    return 'Pasó más de un año desde tu último pedido que cuenta. Confirma con tu compañía si debes iniciarte otra vez.'
  }
  const date = formatDate(status.changesAfter)
  if (status.kind === 'new') return `Llega a ${points} puntos en pedidos este mes para quedar en A1.`
  if (status.kind === 'active') return `Sigues activa hasta el ${date}, aunque no pidas antes.`
  if (status.kind === 'trial') {
    return `Con ${points} puntos en pedidos en un mes vuelves a A1. Si no lo haces a más tardar el ${date}, pasas a T2 y pierdes tus inicios personales.`
  }
  return `Con ${points} puntos en pedidos en un mes vuelves a A1. Si no lo haces a más tardar el ${date}, se desactiva tu número.`
}

/** Estatus de actividad del mes, calculado con los pedidos a la compañía. */
export function StatusCard({ career, linkToProfile = false }: { career: Career; linkToProfile?: boolean }) {
  const { status, lastOrderOn, unclearMonths, pointsThisMonth } = career
  if (!status) return null
  const points = formatPoints(career.minPoints)

  return (
    <QuoteCard title="Tu estatus" id="status-card">
      <p className="flex flex-wrap items-baseline gap-x-3">
        {'code' in status && <span className="font-display text-3xl font-bold">{status.code}</span>}
        <span className="font-medium">{statusLabel(status)}</span>
      </p>
      <p>{statusMessage(status, points)}</p>
      {lastOrderOn && <SummaryRow label="Último pedido que cuenta" value={formatDate(lastOrderOn)} />}
      {pointsThisMonth > 0 && pointsThisMonth < career.minPoints && (
        <SummaryRow label="Este mes llevas" value={`${formatPoints(pointsThisMonth)} de ${points} puntos`} />
      )}
      {unclearMonths > 0 && (
        <p className="rounded-xl bg-[var(--warning-soft)] p-3">
          {unclearMonths === 1
            ? 'Un mes más reciente tiene productos sin puntos y podría contar.'
            : `${unclearMonths} meses más recientes tienen productos sin puntos y podrían contar.`}{' '}
          <Link href="/dashboard/orders" className="text-primary">
            Revisar pedidos
          </Link>
        </p>
      )}
      <p className="text-xs text-[var(--text-secondary)]">
        Se suman los pedidos que hiciste en el mes; el mes cuenta desde {points} puntos. El estatus oficial es el que muestra
        tu compañía.
      </p>
      {linkToProfile && (
        <Link href="/dashboard/career" className="text-primary" id="career-link">
          Ver mi perfil y mi rango
        </Link>
      )}
    </QuoteCard>
  )
}

export function RankCard({ career }: { career: Career }) {
  const { rank, nextRank } = career
  if (!rank) return null

  return (
    <QuoteCard title="Tu rango" id="rank-card">
      <p>
        <span className="block text-lg font-semibold">{rank.rank}</span>
        <span className="text-[var(--text-secondary)]">Desde el {formatDate(rank.since)}</span>
      </p>
      {nextRank && (
        <div className="flex flex-col gap-1 border-t border-[var(--border)] pt-3">
          <p className="text-[var(--text-secondary)]">Siguiente nivel</p>
          <p className="font-medium">{nextRank.name}</p>
          <p>{nextRank.requirement ?? 'Consulta los requisitos en el documento Avanza vigente.'}</p>
        </div>
      )}
      <p className="text-xs text-[var(--text-secondary)]">
        El rango lo escribes tú. SeguimientoPro no calcula ascensos, porque dependen de los datos de tu equipo.
      </p>
    </QuoteCard>
  )
}
