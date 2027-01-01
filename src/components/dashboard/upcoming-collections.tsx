import { Initials, Row, RowList } from '@/components/ui/kit'
import { installmentLabel } from '@/lib/installments'
import { formatCurrency } from '@/lib/utils'
import type { Database } from '@/types/database'

type UpcomingCollection = Database['public']['Views']['v_upcoming_collections']['Row']

const whenLabel = (days: number) => (days <= 0 ? 'Hoy' : days === 1 ? 'Mañana' : `En ${days} días`)

/** Lo que vence en los próximos días, primero lo más cercano. */
export function UpcomingCollections({ collections, currency }: { collections: UpcomingCollection[]; currency: string }) {
  if (collections.length === 0) {
    return <p className="text-[15px] text-[var(--text-secondary)]">Nada vence en los próximos 7 días.</p>
  }

  return (
    <RowList id="upcoming-collections">
      {collections.map((collection) => (
        <Row
          key={`${collection.sale_id}-${collection.installment_number ?? 0}`}
          href={`/dashboard/sales/${collection.sale_id}`}
          lead={<Initials name={collection.client_name ?? ''} className="size-11 text-sm" />}
          title={collection.client_name}
          detail={`Venta #${collection.sale_number}${installmentLabel(collection.installment_number, collection.installment_count)}`}
          amount={formatCurrency(collection.balance ?? 0, currency)}
          note={whenLabel(collection.days_until_due ?? 0)}
        />
      ))}
    </RowList>
  )
}
