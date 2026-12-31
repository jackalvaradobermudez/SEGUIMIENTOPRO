import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { GroupForm } from '@/components/forms/group-form'
import type { Metadata } from 'next'
import { BackNav } from '@/components/layout/back-nav'

export const metadata: Metadata = {
  title: 'Editar grupo — SeguimientoPro',
}

export default async function EditGroupPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: group } = await supabase
    .from('client_groups')
    .select('id, name, discount_percent, credit_days, shipping_cost')
    .eq('id', id)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .single()

  if (!group) notFound()

  return (
    <div className="dashboard-page animate-fade-in">
      <BackNav href="/dashboard/clients/groups" label="Grupos de clientes" confirmLeave />
      <div className="page-header">
        <div>
          <h1 className="page-title">Editar grupo</h1>
          <p className="page-subtitle">{group.name}</p>
        </div>
      </div>

      <div className="max-w-xl">
        <GroupForm
          groupId={group.id}
          defaultValues={{
            name: group.name,
            discount_percent: Number(group.discount_percent),
            credit_days: Number(group.credit_days),
            shipping_cost: Number(group.shipping_cost),
          }}
        />
      </div>
    </div>
  )
}
