import Link from 'next/link'
import { trialDaysLabel, type TrialState } from '@/lib/trial'
import { formatDate } from '@/lib/utils'

/** Aviso en el panel: la última semana de la prueba y los días siguientes a su fin. */
export function TrialNotice({ trial }: { trial: TrialState | null }) {
  if (!trial?.notice) return null
  const active = trial.status === 'active'

  return (
    <div
      id="trial-notice"
      className="mb-6 flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="text-sm">
        <p className="font-semibold text-[var(--text-primary)]">
          {active ? trialDaysLabel(trial.daysLeft) : 'Tu prueba de PRO terminó'}
        </p>
        <p className="mt-0.5 text-[var(--text-secondary)]">
          {active
            ? `Termina el ${formatDate(trial.endsAt)}. Si pagas antes, no pierdes los días que te quedan.`
            : 'Tus clientes, ventas y cobros siguen aquí. Activa PRO para seguir agregando sin límites.'}
        </p>
      </div>
      <Link
        href="/dashboard/settings#plan"
        className="shrink-0 rounded-lg bg-[var(--brand-600)] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[var(--brand-500)]"
      >
        Activar PRO
      </Link>
    </div>
  )
}
