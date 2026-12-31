'use client'

import { useSyncExternalStore } from 'react'
import { X } from 'lucide-react'

const KEY = 'menu-notice-2027'
const EVENT = 'menu-notice-closed'

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange)
  return () => window.removeEventListener(EVENT, onChange)
}

/** Le dice una sola vez, a quien ya usaba la app, dónde quedó cada pantalla. */
export function MenuNotice() {
  const closed = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) === '1',
    () => true,
  )
  if (closed) return null

  function handleClose() {
    localStorage.setItem(KEY, '1')
    window.dispatchEvent(new Event(EVENT))
  }

  return (
    <div className="mb-5 flex items-start gap-3 rounded-xl bg-[#EFF4FF] p-4 text-sm text-slate-700" id="menu-notice">
      <p className="min-w-0 flex-1">
        <strong className="font-semibold text-slate-900">Tu menú ahora es más corto.</strong> Inventario, Catálogo y Pedidos están en
        Productos. Recompras, en Clientes. Cotizaciones, en Ventas. Calendario, en Inicio. Reportes y Documentos, en Mi negocio.
      </p>
      <button
        type="button"
        onClick={handleClose}
        aria-label="Cerrar el aviso"
        className="-m-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-white"
      >
        <X size={16} />
      </button>
    </div>
  )
}
