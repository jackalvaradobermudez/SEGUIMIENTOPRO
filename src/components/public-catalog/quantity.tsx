import { Minus, Plus } from 'lucide-react'

const STEP = 'flex h-full w-11 shrink-0 items-center justify-center text-slate-900 hover:bg-slate-100 disabled:opacity-30'

export function Quantity({
  name,
  quantity,
  max,
  onChange,
}: {
  name: string
  quantity: number
  max: number
  onChange: (quantity: number) => void
}) {
  if (quantity === 0) {
    return (
      <button
        type="button"
        onClick={() => onChange(1)}
        aria-label={`Agregar ${name}`}
        className="flex h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-sm font-semibold text-white transition-colors hover:bg-slate-700"
      >
        <Plus size={16} />
        Agregar
      </button>
    )
  }
  return (
    <div role="group" aria-label={`Cantidad de ${name}`} className="flex h-11 w-full items-center overflow-hidden rounded-lg border border-slate-900 bg-white">
      <button type="button" className={STEP} onClick={() => onChange(quantity - 1)} aria-label="Quitar uno">
        <Minus size={16} />
      </button>
      <span className="flex-1 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button type="button" className={STEP} disabled={quantity >= max} onClick={() => onChange(quantity + 1)} aria-label="Agregar uno">
        <Plus size={16} />
      </button>
    </div>
  )
}
