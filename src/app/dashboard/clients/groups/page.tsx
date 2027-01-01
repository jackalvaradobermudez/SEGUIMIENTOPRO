import Link from 'next/link'
import { Users } from 'lucide-react'
import { Row, RowList } from '@/components/ui/kit'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { formatCurrency } from '@/lib/utils'
import { DeleteGroupButton } from './delete-group-button'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Grupos de clientes — SeguimientoPro',
}

export default async function ClientGroupsPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: groups } = await supabase
    .from('client_groups')
    .select('id, name, discount_percent, credit_days, shipping_cost')
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .order('name', { ascending: true })

  const { data: clients } = await supabase
    .from('clients')
    .select('group_id')
    .eq('business_id', business.id)
    .is('deleted_at', null)

  const countByGroup = new Map<string, number>()
  for (const client of clients ?? []) {
    if (client.group_id) {
      countByGroup.set(client.group_id, (countByGroup.get(client.group_id) ?? 0) + 1)
    }
  }

  const rows = groups ?? []

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Grupos de clientes</h1>
          <p className="page-subtitle">
            Dales a varios el mismo descuento, plazo o envío
          </p>
        </div>

        <div className="header-quick-links">
          <Link href="/dashboard/clients/groups/new" id="new-group-button" className="quick-link is-primary">
            <Users size={16} />
            Nuevo grupo
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="empty-placeholder">
          <Users size={32} color="var(--text-subtle)" />
          <p>Aún no tienes grupos de clientes.</p>
          <Link href="/dashboard/clients/groups/new" className="placeholder-cta">
            Crea tu primer grupo
          </Link>
        </div>
      ) : (
        <RowList id="groups-list">
          {rows.map((group) => {
            const members = countByGroup.get(group.id) ?? 0
            const terms = [
              Number(group.discount_percent) > 0 && `${group.discount_percent} % de descuento`,
              Number(group.credit_days) > 0 && `${group.credit_days} días para pagar`,
              Number(group.shipping_cost) > 0 && `envío de ${formatCurrency(Number(group.shipping_cost), business.currency)}`,
            ].filter(Boolean)
            return (
              <Row
                key={group.id}
                href={`/dashboard/clients/groups/${group.id}`}
                lead={
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-600)]">
                    <Users className="size-5" aria-hidden />
                  </span>
                }
                title={group.name}
                detail={
                  <>
                    <span className="block">{members === 1 ? '1 cliente' : `${members} clientes`}</span>
                    {terms.length > 0 && <span className="block first-letter:uppercase">{terms.join(' · ')}</span>}
                  </>
                }
                action={<DeleteGroupButton groupId={group.id} groupName={group.name} />}
              />
            )
          })}
        </RowList>
      )}
    </div>
  )
}
