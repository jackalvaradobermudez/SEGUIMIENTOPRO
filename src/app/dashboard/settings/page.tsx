import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { currentYearMonth } from '@/lib/time'
import { BusinessSettingsForm } from '@/components/forms/business-settings-form'
import { GoalForm } from '@/components/forms/goal-form'
import { ChangePasswordForm } from '@/components/forms/change-password-form'
import { AccountDangerZone } from '@/components/settings/account-danger-zone'
import { WhatsAppTemplatesSection } from '@/components/settings/whatsapp-templates-section'
import { NotificationsSettingsCard } from '@/components/settings/notifications-settings-card'
import { AuditLogSection } from '@/components/settings/audit-log-section'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PlanUpgradeSection } from '@/components/billing/plan-upgrade-section'
import { PlanPicker } from '@/components/billing/plan-picker'
import { hasPaidAnnual } from '@/lib/pro-plans'
import { canRenewPlan } from '@/lib/wompi/config'
import { trialDaysLabel, trialState } from '@/lib/trial'
import { formatDate } from '@/lib/utils'
import { isEmailConfigured } from '@/lib/email/send'
import { LogoutButton } from './logout-button'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Configuración — SeguimientoPro',
}

export default async function SettingsPage() {
  const business = await getActiveBusiness()
  const trial = trialState(business)
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  // Si no se puede leer, se muestra el precio normal: nunca uno menor al que se cobra.
  const paidAnnualBefore = await hasPaidAnnual(supabase, business.id).catch(() => true)

  const { year, month } = currentYearMonth(business.timezone)
  const { data: goal } = await supabase
    .from('goals')
    .select('*')
    .eq('business_id', business.id)
    .eq('period_year', year)
    .eq('period_month', month)
    .maybeSingle()

  const { data: emailPreferences } = await supabase
    .from('businesses')
    .select('email_client_alerts, email_weekly_summary')
    .eq('id', business.id)
    .maybeSingle()

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Configuración</h1>
          <p className="page-subtitle">Gestiona la información de tu negocio y tus metas</p>
        </div>
      </div>

      <div className="flex max-w-3xl flex-col gap-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Negocio</CardTitle>
          </CardHeader>
          <CardContent>
            <BusinessSettingsForm business={business} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Perfil de consultora</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-2 text-sm">
            <p className="text-[var(--text-secondary)]">
              Si vendes para una compañía como Mary Kay, guarda tu rango y mira hasta cuándo sigues activa.
            </p>
            <Link href="/dashboard/career" className="font-medium text-primary" id="settings-career-link">
              Abrir mi perfil
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Meta del mes</CardTitle>
          </CardHeader>
          <CardContent>
            <GoalForm
              goal={
                goal
                  ? {
                      sales_target: goal.sales_target ?? 0,
                      collection_target: goal.collection_target ?? 0,
                    }
                  : null
              }
            />
          </CardContent>
        </Card>

        <Card id="plan">
          <CardHeader>
            <CardTitle className="text-base">Plan</CardTitle>
          </CardHeader>
          <CardContent>
            {business.plan === 'pro' ? (
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">{trial ? 'Prueba gratis de PRO' : 'Plan PRO'}</p>
                <p className="text-sm text-[var(--text-secondary)]">
                  {trial
                    ? `${trialDaysLabel(trial.daysLeft)}. Termina el ${formatDate(trial.endsAt)} y no se cobra nada solo: si no pagas, pasas al plan Gratis y conservas tus datos.`
                    : business.plan_expires_at
                    ? `Activo hasta ${formatDate(business.plan_expires_at)}`
                    : 'Activo — sin límites.'}
                </p>
                {canRenewPlan(business.plan_expires_at) && (
                  <div className="mt-3 flex flex-col items-start gap-2">
                    <p className="text-sm text-[var(--text-secondary)]">
                      {trial ? 'Al pagar' : 'Al renovar'} se suman los días nuevos a los que te quedan.
                    </p>
                    <PlanPicker label={trial ? 'Activar PRO' : 'Renovar PRO'} paidAnnualBefore={paidAnnualBefore} />
                  </div>
                )}
              </div>
            ) : (
              <PlanUpgradeSection trialEndedOn={trial?.endsAt} paidAnnualBefore={paidAnnualBefore} />
            )}
          </CardContent>
        </Card>

        <WhatsAppTemplatesSection />

        <NotificationsSettingsCard
          emailPreferences={{
            clientAlerts: emailPreferences?.email_client_alerts ?? false,
            weeklySummary: emailPreferences?.email_weekly_summary ?? false,
          }}
          emailEnabled={isEmailConfigured()}
        />

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cuenta</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-6">
              <div>
                <p className="text-sm text-muted-foreground">Correo electrónico</p>
                <p className="text-sm font-medium">{user?.email ?? '—'}</p>
              </div>
              <div className="flex flex-col gap-4 border-t pt-6">
                <p className="text-sm font-semibold text-[var(--text-primary)]">Cambiar contraseña</p>
                <ChangePasswordForm />
              </div>
              <AccountDangerZone />
              <LogoutButton />
            </div>
          </CardContent>
        </Card>

        <AuditLogSection />
      </div>
    </div>
  )
}
