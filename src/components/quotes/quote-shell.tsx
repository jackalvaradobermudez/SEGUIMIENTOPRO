import { BackNav, type BackTarget } from '@/components/layout/back-nav'

/** Encabezado y ancho de las pantallas de una cotización. */
export function QuoteShell({
  title,
  subtitle,
  back,
  children,
}: {
  title: string
  subtitle?: React.ReactNode
  back: BackTarget
  children: React.ReactNode
}) {
  return (
    // Sin la animación de entrada: su transform impediría fijar la barra de «Revisar» abajo.
    <div className="dashboard-page">
      <BackNav {...back} />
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
      className={`flex h-fit flex-col gap-3 rounded-3xl border border-[var(--border)] bg-white p-5 text-[15px] ${className}`}
    >
      {title && <h2 className="text-lg font-bold">{title}</h2>}
      {children}
    </section>
  )
}
