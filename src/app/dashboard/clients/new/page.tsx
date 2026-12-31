import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { ClientForm } from '@/components/forms/client-form'
import type { Metadata } from 'next'
import { BackNav } from '@/components/layout/back-nav'

export const metadata: Metadata = {
  title: 'Nuevo cliente — SeguimientoPro',
}

export default async function NewClientPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: groups } = await supabase
    .from('client_groups')
    .select('id, name')
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .order('name', { ascending: true })

  return (
    <div className="dashboard-page animate-fade-in">
      <BackNav href="/dashboard/clients" label="Clientes" confirmLeave />
      <div className="page-header">
        <div>
          <h1 className="page-title">Nuevo cliente</h1>
          <p className="page-subtitle">Con el nombre basta; lo demás puedes agregarlo después</p>
        </div>
      </div>

      <div className="max-w-xl">
        <ClientForm groups={groups ?? []} />
      </div>
    </div>
  )
}
