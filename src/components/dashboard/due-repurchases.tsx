import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const VISIBLE = 3

export function DueRepurchases({ clients }: { clients: { id: string; name: string; products: string[] }[] }) {
  return (
    <Card id="dash-repurchases">
      <CardHeader>
        <CardTitle className="text-base font-bold">Se les está acabando un producto</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 text-sm">
        <ul className="flex flex-col divide-y divide-[var(--border)]">
          {clients.slice(0, VISIBLE).map((client) => (
            <li key={client.id} className="py-3">
              <span className="block truncate font-semibold">{client.name}</span>
              <span className="block truncate text-[var(--text-secondary)]">{client.products.join(', ')}</span>
            </li>
          ))}
        </ul>
        <Link href="/dashboard/repurchases" className="text-primary">
          {clients.length === 1 ? 'Escribirle' : `Escribirles a los ${clients.length}`}
        </Link>
      </CardContent>
    </Card>
  )
}
