import Link from 'next/link'
import { Users, Pencil } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { formatCurrency } from '@/lib/utils'
import { DeleteGroupButton } from './delete-group-button'
import type { Metadata } from 'next'
import { BackNav } from '@/components/layout/back-nav'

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
      <BackNav href="/dashboard/clients" label="Clientes" />
      <div className="page-header">
        <div>
          <h1 className="page-title">Grupos de clientes</h1>
          <p className="page-subtitle">
            Agrupa clientes con descuento, plazo de pago o envío diferenciado
          </p>
        </div>

        <div className="header-quick-links">
          <Link href="/dashboard/clients/groups/new" id="new-group-button" className="quick-link">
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
        <div className="sp-card">
          <div className="sp-card-content !p-0 overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Grupo</th>
                  <th className="text-right">Descuento</th>
                  <th className="text-right">Plazo</th>
                  <th className="text-right">Envío</th>
                  <th className="text-right">Clientes</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((group) => (
                  <tr key={group.id}>
                    <td className="font-semibold text-[var(--text-primary)]">
                      <Link
                        href={`/dashboard/clients/groups/${group.id}`}
                        className="text-[var(--text-primary)] hover:text-[var(--brand-500)] transition-colors"
                      >
                        {group.name}
                      </Link>
                    </td>
                    <td className="text-right text-[var(--text-secondary)] tabular-nums">
                      {Number(group.discount_percent) > 0 ? `${group.discount_percent}%` : '—'}
                    </td>
                    <td className="text-right text-[var(--text-secondary)] tabular-nums">
                      {Number(group.credit_days) > 0 ? `${group.credit_days} días` : '—'}
                    </td>
                    <td className="text-right text-[var(--text-secondary)] tabular-nums">
                      {Number(group.shipping_cost) > 0
                        ? formatCurrency(Number(group.shipping_cost), business.currency)
                        : '—'}
                    </td>
                    <td className="text-right text-[var(--text-secondary)] tabular-nums">
                      {countByGroup.get(group.id) ?? 0}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/dashboard/clients/groups/${group.id}`}
                          className="text-[var(--text-muted)] hover:text-[var(--brand-500)] transition-colors"
                          aria-label={`Editar ${group.name}`}
                        >
                          <Pencil size={14} />
                        </Link>
                        <DeleteGroupButton groupId={group.id} groupName={group.name} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
