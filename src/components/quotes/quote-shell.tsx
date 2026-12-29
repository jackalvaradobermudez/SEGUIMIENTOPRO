import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

/** Encabezado y ancho de las pantallas de una cotización. */
export function QuoteShell({
  title,
  subtitle,
  back,
  children,
}: {
  title: string
  subtitle?: React.ReactNode
  back: { href: string; label: string }
  children: React.ReactNode
}) {
  return (
    <div className="dashboard-page animate-fade-in">
      <Link href={back.href} className="mb-4 inline-flex items-center gap-1.5 text-sm text-primary">
        <ArrowLeft size={16} />
        {back.label}
      </Link>
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}

export function QuoteCard({
  title,
  className = '',
  id,
  children,
}: {
  title?: string
  className?: string
  id?: string
  children: React.ReactNode
}) {
  return (
    <section
      id={id}
      className={`flex h-fit flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 text-sm ${className}`}
    >
      {title && <h2 className="text-base font-semibold">{title}</h2>}
      {children}
    </section>
  )
}
