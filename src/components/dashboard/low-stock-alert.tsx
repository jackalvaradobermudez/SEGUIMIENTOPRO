import Link from 'next/link'

interface LowStockAlertProps {
  count: number
  products: Array<{ id: string; name: string; stock: number }>
}

const VISIBLE = 3

/** Aviso corto: la lista completa está en Inventario. */
export function LowStockAlert({ count, products }: LowStockAlertProps) {
  if (count === 0) return null

  const names = products.slice(0, VISIBLE).map((p) => p.name)
  const rest = count - names.length
  return (
    <div
      id="low-stock"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[var(--warning-soft)] p-4 text-[15px] sm:px-5"
    >
      <p className="min-w-0 flex-1 basis-60">
        <strong className="font-semibold">{count === 1 ? 'Te queda poco de 1 producto' : `Te queda poco de ${count} productos`}:</strong>{' '}
        {names.join(', ')}
        {rest > 0 && ` y ${rest} más`}.
      </p>
      <Link href="/dashboard/inventory?estado=reponer" className="quick-link">
        Ver qué reponer
      </Link>
    </div>
  )
}
