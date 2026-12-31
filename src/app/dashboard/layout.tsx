import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { actionDateISO } from '@/lib/time'
import { trialState } from '@/lib/trial'
import Sidebar from '@/components/layout/sidebar'
import { BottomNav } from '@/components/layout/bottom-nav'
import { MenuNotice } from '@/components/layout/menu-notice'
import { SectionTabs } from '@/components/layout/section-tabs'
import Header from '@/components/layout/header'
import { SidebarProvider } from '@/components/layout/sidebar-provider'
import { leadsUnit } from '@/lib/career'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'SeguimientoPro — Inicio',
  description: 'Gestiona tus ventas, clientes y cobros en un solo lugar',
}

/** Las cuentas anteriores conocieron el menú largo y reciben un aviso. */
const MENU_CHANGED_AT = '2027-01-01'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const business = await getActiveBusiness()
  const trial = trialState(business)

  const { data: rank } = await supabase
    .from('rank_history')
    .select('rank')
    .eq('business_id', business.id)
    .order('since', { ascending: false })
    .limit(1)
    .maybeSingle()

  const isLeader = leadsUnit(rank?.rank)

  return (
    <SidebarProvider>
      <Sidebar plan={business.plan} planExpiresAt={business.plan_expires_at && actionDateISO(business.plan_expires_at, business.timezone)} showUnit={isLeader} trialDaysLeft={trial?.status === 'active' ? trial.daysLeft : null} />
      <div className="dashboard-main">
        <Header user={user} isLeader={isLeader} />
        <main className="dashboard-content" id="main-content" role="main">
          {user.created_at < MENU_CHANGED_AT && <MenuNotice />}
          <SectionTabs isLeader={isLeader} />
          {children}
        </main>
        <BottomNav />
      </div>
    </SidebarProvider>
  )
}
