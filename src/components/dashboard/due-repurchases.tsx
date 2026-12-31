import { Initials, Row, RowList, SectionTitle } from '@/components/ui/kit'

const VISIBLE = 3

export function DueRepurchases({ clients }: { clients: { id: string; name: string; products: string[] }[] }) {
  return (
    <section id="dash-repurchases">
      <SectionTitle href="/dashboard/repurchases" linkLabel={clients.length === 1 ? 'Escribirle' : `Escribirles a los ${clients.length}`}>
        Se les está acabando
      </SectionTitle>
      <RowList>
        {clients.slice(0, VISIBLE).map((client) => (
          <Row
            key={client.id}
            href="/dashboard/repurchases"
            lead={<Initials name={client.name} className="size-11 text-sm" />}
            title={client.name}
            detail={<span className="line-clamp-1">{client.products.join(', ')}</span>}
          />
        ))}
      </RowList>
    </section>
  )
}
