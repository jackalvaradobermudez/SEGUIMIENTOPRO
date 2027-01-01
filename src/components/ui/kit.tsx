import type { ReactNode } from 'react'
import Link from 'next/link'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Las piezas con las que se arma cualquier pantalla. Nacieron en la de nueva venta. */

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

export function chipClass(pressed?: boolean) {
  return cn(
    'inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-[15px] font-medium transition-colors',
    pressed
      ? 'border-plum bg-plum text-white hover:text-white'
      : 'border-[var(--border-strong)] bg-white text-[var(--text)] hover:bg-slate-50 hover:text-[var(--text)]',
  )
}

export function Chip({ pressed, className, ...props }: { pressed?: boolean } & React.ComponentProps<'button'>) {
  return <button type="button" aria-pressed={pressed} className={cn(chipClass(pressed), 'cursor-pointer', className)} {...props} />
}

/** Fila de opciones: en el celular se desliza en vez de apilarse. */
export function ChipRow({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0', className)}
    >
      {children}
    </div>
  )
}

export function SearchField({
  value,
  onChange,
  label,
  className,
  ...props
}: { value: string; onChange: (value: string) => void; label: string } & Omit<React.ComponentProps<'input'>, 'value' | 'onChange'>) {
  return (
    <div className={cn('relative w-full', className)}>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[var(--text-secondary)]" aria-hidden />
      <input
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        className="h-14 w-full bg-white! pl-12! pr-12! text-base!"
        {...props}
      />
      {value && (
        <button
          type="button"
          aria-label="Borrar la búsqueda"
          onClick={() => onChange('')}
          className="absolute right-1.5 top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full"
        >
          <X className="size-5" />
        </button>
      )}
    </div>
  )
}

/** Tarjeta que contiene una lista de filas. */
export function RowList({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul
      className={cn('divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-white', className)}
      {...props}
    />
  )
}

const AMOUNT_TONE = {
  default: 'text-[var(--text)]',
  warning: 'text-[var(--warning)]',
  danger: 'text-[var(--danger)]',
  success: 'text-[var(--success)]',
  quiet: 'text-[var(--text-secondary)]',
}
export type AmountTone = keyof typeof AMOUNT_TONE

/** Una fila: a la izquierda quién o qué, a la derecha cuánto. Toda la fila abre el detalle. */
export function Row({
  href,
  lead,
  title,
  detail,
  amount,
  amountTone = 'default',
  note,
  action,
  children,
  id,
}: {
  href?: string
  lead?: ReactNode
  title: ReactNode
  detail?: ReactNode
  amount?: ReactNode
  amountTone?: AmountTone
  /** Debajo del valor: un estado o una fecha. */
  note?: ReactNode
  /** Botones que no abren el detalle. */
  action?: ReactNode
  /** Contenido a todo el ancho, debajo de la fila. */
  children?: ReactNode
  id?: string
}) {
  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-base leading-snug font-semibold text-[var(--text)]">{title}</span>
        {detail && <span className="mt-0.5 block text-sm text-[var(--text-secondary)]">{detail}</span>}
      </span>
      {(amount != null || note) && (
        <span className="flex shrink-0 flex-col items-end gap-1 text-right">
          {amount != null && <span className={cn('text-base font-bold tabular-nums', AMOUNT_TONE[amountTone])}>{amount}</span>}
          {note && <span className="text-sm text-[var(--text-secondary)]">{note}</span>}
        </span>
      )}
    </>
  )
  const layout = 'flex min-h-18 min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left sm:px-5'
  return (
    <li id={id}>
      <div className="flex items-center">
        {href ? (
          <Link href={href} className={cn(layout, 'transition-colors hover:bg-slate-50')}>
            {body}
          </Link>
        ) : (
          <div className={layout}>{body}</div>
        )}
        {action && <div className="flex shrink-0 items-center gap-1 pr-3 sm:pr-4">{action}</div>}
      </div>
      {children && <div className="px-4 pb-4 sm:px-5">{children}</div>}
    </li>
  )
}

/** Cifras del encabezado: de a dos en el celular, para que la lista quede a la vista. */
export function Stats({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4', className)} {...props} />
}

export function Stat({
  label,
  value,
  tone = 'default',
  detail,
  href,
  id,
}: {
  label: string
  value: ReactNode
  tone?: AmountTone
  detail?: ReactNode
  href?: string
  id?: string
}) {
  const body = (
    <>
      <span className="block text-sm text-[var(--text-secondary)]">{label}</span>
      <span className={cn('mt-1 block text-xl font-bold tracking-tight tabular-nums sm:text-2xl', AMOUNT_TONE[tone])}>{value}</span>
      {detail && <span className="mt-1 block text-[13px] leading-snug text-[var(--text-secondary)]">{detail}</span>}
    </>
  )
  const box = 'block min-w-0 rounded-3xl border border-[var(--border)] bg-white p-4 sm:p-5'
  return href ? (
    <Link href={href} id={id} className={cn(box, 'transition-colors hover:bg-slate-50')}>
      {body}
    </Link>
  ) : (
    <div id={id} className={box}>
      {body}
    </div>
  )
}

/** Título de una parte de la pantalla, con su enlace a lo demás. */
export function SectionTitle({ children, href, linkLabel, id }: { children: ReactNode; href?: string; linkLabel?: string; id?: string }) {
  return (
    <div className="section-header">
      <h2 className="section-title">{children}</h2>
      {href && (
        <Link href={href} className="section-link" id={id}>
          {linkLabel ?? 'Ver todo'}
        </Link>
      )}
    </div>
  )
}
