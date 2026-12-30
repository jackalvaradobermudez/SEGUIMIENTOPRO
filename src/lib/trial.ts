export const TRIAL_DAYS = 30

/** Días finales de la prueba en que se avisa, y días en que se sigue avisando después. */
const NOTICE_BEFORE = 7
const NOTICE_AFTER = 14

const DAY_MS = 86_400_000

type PlanDates = { plan: string; plan_expires_at: string | null; trial_ends_at: string | null }

export type TrialState = { status: 'active' | 'ended'; endsAt: string; daysLeft: number; notice: boolean }

/** Estado de la prueba gratis, o null si nunca hubo, ya se pagó o el plan no vence. */
export function trialState(business: PlanDates, now = new Date()): TrialState | null {
  const { plan, plan_expires_at, trial_ends_at: endsAt } = business
  if (!endsAt) return null

  const left = (Date.parse(endsAt) - now.getTime()) / DAY_MS
  if (plan === 'pro') {
    // Un pago mueve el vencimiento: desde ahí ya no es prueba.
    if (!plan_expires_at || Date.parse(plan_expires_at) !== Date.parse(endsAt)) return null
    const daysLeft = Math.max(Math.ceil(left), 0)
    return { status: 'active', endsAt, daysLeft, notice: daysLeft <= NOTICE_BEFORE }
  }
  return { status: 'ended', endsAt, daysLeft: 0, notice: left > -NOTICE_AFTER }
}

export function trialDaysLabel(daysLeft: number): string {
  if (daysLeft <= 1) return 'Último día de prueba'
  return `Quedan ${daysLeft} días de prueba`
}
