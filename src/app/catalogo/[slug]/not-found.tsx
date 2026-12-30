import { Store } from 'lucide-react'

export default function CatalogNotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <Store size={40} className="text-slate-400" aria-hidden />
      <h1 className="text-2xl font-bold text-slate-900">Este catálogo no está disponible</h1>
      <p className="text-slate-600">Puede que el enlace haya cambiado. Pídele a tu consultora el enlace nuevo.</p>
    </main>
  )
}
