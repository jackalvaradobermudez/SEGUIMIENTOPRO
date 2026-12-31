import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { trialState } from '@/lib/trial'
import Sidebar from '@/components/layout/sidebar'
import Header from '@/components/layout/header'
import { SidebarProvider } from '@/components/layout/sidebar-provider'
import { leadsUnit } from '@/lib/career'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'SeguimientoPro — Dashboard',
  description: 'Gestiona tus ventas, clientes y cobros en un solo lugar',
}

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

  return (
    <SidebarProvider>
      <Sidebar plan={business.plan} planExpiresAt={business.plan_expires_at} showUnit={leadsUnit(rank?.rank)} trialDaysLeft={trial?.status === 'active' ? trial.daysLeft : null} />
      <div className="dashboard-main">
        <Header user={user} />
        <main className="dashboard-content" id="main-content" role="main">
          {children}
        </main>
      </div>
    </SidebarProvider>
  )
}
