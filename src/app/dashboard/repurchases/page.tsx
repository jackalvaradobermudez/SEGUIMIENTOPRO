import type { Metadata } from 'next'
import { RepurchaseList } from '@/components/repurchases/repurchase-list'
import { Initials, Row, RowList, SectionTitle } from '@/components/ui/kit'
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

      <SectionTitle>Próximas semanas</SectionTitle>
      {upcoming.length === 0 ? (
        <p className="text-[15px] text-[var(--text-secondary)]">
          No hay más productos por acabarse en los próximos {UPCOMING_DAYS} días.
        </p>
      ) : (
        <RowList>
          {upcoming.map(({ client, items }) => (
            <Row
              key={client.id}
              href={`/dashboard/clients/${client.id}`}
              lead={<Initials name={client.name} className="size-11 text-sm" />}
              title={client.name}
              detail={items.map((item) => (
                <span key={item.key} className="block">
                  {item.name}: {runsOutText(item, today)}
                </span>
              ))}
            />
          ))}
        </RowList>
      )}

      <p className="mt-6 text-sm text-[var(--text-secondary)]">
        Te avisamos {LEAD_DAYS} días antes de que se le acabe. Al comienzo la duración es un estimado que puedes cambiar en cada
        producto; desde la tercera compra se usa el ritmo de cada cliente.
      </p>
    </div>
  )
}
