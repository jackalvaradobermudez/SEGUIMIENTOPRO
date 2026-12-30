import { History } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const ENTITY_LABELS: Record<string, string> = {
  products: 'Producto',
  clients: 'Cliente',
  sales: 'Venta',
}

const ACTION_LABELS: Record<string, string> = {
  create: 'creó',
  update: 'actualizó',
  delete: 'eliminó',
}

export async function AuditLogSection() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: logs } = await supabase
    .from('audit_log')
    .select('id, entity, entity_id, action, created_at')
    .eq('business_id', business.id)
    .order('created_at', { ascending: false })
    .limit(30)

  const items = logs ?? []
  const productIds = items.filter((l) => l.entity === 'products').map((l) => l.entity_id)
  const clientIds = items.filter((l) => l.entity === 'clients').map((l) => l.entity_id)
  const saleIds = items.filter((l) => l.entity === 'sales').map((l) => l.entity_id)

  const [pr, cl, sl] = await Promise.all([
    productIds.length ? supabase.from('products').select('id, name').in('id', productIds) : Promise.resolve({ data: [] }),
    clientIds.length ? supabase.from('clients').select('id, name').in('id', clientIds) : Promise.resolve({ data: [] }),
    saleIds.length ? supabase.from('sales').select('id, sale_number').in('id', saleIds) : Promise.resolve({ data: [] }),
  ])

  const name = new Map<string, string>()
  for (const p of pr.data ?? []) name.set(`products:${p.id}`, p.name)
  for (const c of cl.data ?? []) name.set(`clients:${c.id}`, c.name)
  for (const s of sl.data ?? []) name.set(`sales:${s.id}`, `#${s.sale_number}`)

  const fmt = (d: string) =>
    new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d))

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <History size={16} className="text-slate-400" />
          Historial de cambios
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">Aún no hay cambios registrados.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {items.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">
                  <span className="font-medium text-[var(--text-primary)]">{ENTITY_LABELS[l.entity] ?? l.entity}</span>{' '}
                  <span className="text-[var(--text-secondary)]">{ACTION_LABELS[l.action] ?? l.action}</span>{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {name.get(`${l.entity}:${l.entity_id}`) ?? '(eliminado)'}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-[var(--text-secondary)]">{fmt(l.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
