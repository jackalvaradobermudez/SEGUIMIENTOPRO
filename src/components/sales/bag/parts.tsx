'use client'

import type { ReactNode } from 'react'
import { Minus, Plus, Trash2, X } from 'lucide-react'
import { SheetClose, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

export function Stepper({
  quantity,
  name,
  onAdd,
  onRemove,
  quiet = false,
}: {
  quantity: number
  name: string
  onAdd: () => void
  onRemove: () => void
  /** En la bolsa: sin color, y con una caneca cuando queda la última unidad. */
  quiet?: boolean
}) {
  const RemoveIcon = quiet && quantity === 1 ? Trash2 : Minus
  return (
    <span
      role="group"
      aria-label={`Cantidad de ${name}`}
      className={cn(
        'inline-flex h-11 shrink-0 items-center rounded-full',
        quiet ? 'bg-slate-100 text-[var(--text)]' : 'bg-primary text-primary-foreground shadow-md',
      )}
    >
      <button type="button" className="flex size-11 items-center justify-center" aria-label={`Quitar uno: ${name}`} onClick={onRemove}>
        <RemoveIcon className="size-4" />
      </button>
      <span className="min-w-5 text-center text-base font-semibold tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button type="button" className="flex size-11 items-center justify-center" aria-label={`Agregar otro: ${name}`} onClick={onAdd}>
        <Plus className="size-4" />
      </button>
    </span>
  )
}

export function Chip({ pressed, className, ...props }: { pressed?: boolean } & React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        'h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-[15px] font-medium transition-colors',
        pressed ? 'border-primary bg-primary text-primary-foreground' : 'border-[var(--border-strong)] bg-white text-[var(--text)] hover:bg-slate-50',
        className,
      )}
      {...props}
    />
  )
}

export function BigButton({ className, ...props }: React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn(
        'flex min-h-14 w-full items-center justify-center rounded-2xl bg-primary px-4 text-lg font-semibold tabular-nums text-primary-foreground transition-colors hover:bg-[var(--brand-600)] disabled:bg-slate-200 disabled:text-slate-600',
        className,
      )}
      {...props}
    />
  )
}

export function SheetBody({ title, footer, children }: { title: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="flex items-center gap-2 pb-1 pl-5 pr-2 pt-3">
        <SheetTitle className="min-w-0 flex-1 text-xl font-bold">{title}</SheetTitle>
        <SheetClose className="flex size-11 items-center justify-center rounded-full hover:bg-slate-100" aria-label="Cerrar">
          <X className="size-5" />
        </SheetClose>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-1">{children}</div>
      {footer && <div className="border-t border-[var(--border)] px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">{footer}</div>}
    </>
  )
}

export function Initials({ name, className }: { name: string; className?: string }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('')
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-14 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-base font-bold uppercase text-[var(--brand-600)]',
        className,
      )}
    >
      {letters}
    </span>
  )
}
