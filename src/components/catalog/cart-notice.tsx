import Link from 'next/link'

/** Aviso en el formulario cuando los productos vienen del catálogo. */
export function CartNotice({ found, missing }: { found: number; missing: number }) {
  if (found + missing === 0) return null
  return (
    <p className="mb-6 rounded-xl bg-slate-100 p-3 text-sm">
      {found === 1 ? 'Trajiste 1 producto del catálogo.' : `Trajiste ${found} productos del catálogo.`}
      {missing > 0 && ` ${missing === 1 ? 'Otro ya no está' : `Otros ${missing} ya no están`} entre tus productos activos.`}{' '}
      <Link href="/dashboard/catalog" className="text-primary">Cambiar la selección</Link>
    </p>
  )
}
