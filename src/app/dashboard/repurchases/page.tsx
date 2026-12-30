import Link from 'next/link'
import type { Metadata } from 'next'
import { RepurchaseList } from '@/components/repurchases/repurchase-list'
import { isCollectionTime, nextCollectionSlot } from '@/lib/reminders/collection-days'
import { loadRepurchases } from '@/lib/repurchase/load'
import { LEAD_DAYS, SNOOZE_DAYS, UPCOMING_DAYS } from '@/lib/repurchase/plan'
import { runsOutText, toRepurchaseRow } from '@/lib/repurchase/rows'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { actionDateISO, addDaysISO, currentHour, todayISO } from '@/lib/time'
import { formatDate } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Recompras — SeguimientoPro',
}

const DONE_LABEL: Record<string, string> = {
  sent: 'mensaje enviado',
  snoozed: `aplazado ${SNOOZE_DAYS} días`,
  dismissed: 'sin aviso hasta que compre de nuevo',
}

export default async function RepurchasesPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const today = todayISO(business.timezone)

  const [{ due, upcoming }, { data: recent }] = await Promise.all([
    loadRepurchases(supabase, business),
    supabase
      .from('repurchase_followups')
      .select('id, action, created_at, clients(name)')
      .eq('business_id', business.id)
      .gte('created_at', addDaysISO(today, -1))
      .order('created_at', { ascending: false }),
  ])

  const rows = due.map((r) => toRepurchaseRow(r, { businessName: business.name, currency: business.currency, today }))
  const done = (recent ?? [])
    .filter((f) => actionDateISO(f.created_at, business.timezone) === today)
    .map((f) => ({ id: f.id, clientName: f.clients?.name ?? '—', label: DONE_LABEL[f.action] }))

  const hour = currentHour(business.timezone)
  let closedNote: string | null = null
  if (!isCollectionTime(today, hour)) {
    const next = nextCollectionSlot(today, hour)
    closedNote = `Ahora no se permiten mensajes comerciales. Podrás enviarlos ${next.date === today ? 'hoy' : `el ${formatDate(next.date)}`} desde las ${next.hour} a. m.`
  }

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Recompras</h1>
          <p className="page-subtitle">A quién escribirle hoy porque se le está acabando un producto</p>
        </div>
      </div>

      <RepurchaseList rows={rows} done={done} closedNote={closedNote} />

      <div className="section-header">
        <h2 className="section-title">Próximas semanas</h2>
      </div>
      <div className="sp-card">
        <div className="sp-card-content !pt-6 text-sm">
          {upcoming.length === 0 ? (
            <p className="text-[var(--text-secondary)]">No hay más productos por acabarse en los próximos {UPCOMING_DAYS} días.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-[var(--border)]">
              {upcoming.map(({ client, items }) => (
                <li key={client.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <Link href={`/dashboard/clients/${client.id}`} className="font-semibold text-[var(--text-primary)] hover:underline">
                    {client.name}
                  </Link>
                  {items.map((item) => (
                    <span key={item.key} className="text-[var(--text-secondary)]">
                      {item.name}: {runsOutText(item, today)}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <p className="mt-6 text-sm text-[var(--text-secondary)]">
        El aviso aparece {LEAD_DAYS} días antes de que se acabe el producto. Al comienzo la duración es un estimado que puedes
        cambiar en cada producto; desde la tercera compra se usa el ritmo de cada cliente.
      </p>
    </div>
  )
}
