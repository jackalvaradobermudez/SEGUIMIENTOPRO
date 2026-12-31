'use client'

import { useEffect, useRef, type MouseEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, House } from 'lucide-react'

const LINK_CLASS =
  'inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-primary transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)]'

export type BackTarget = {
  href: string
  label: string
  /** En formularios que no guardan borrador: si se escribió algo, pregunta antes de salir. */
  confirmLeave?: boolean
}

/** Botones para volver a la lista de donde sale una pantalla, o al inicio. Va encima del título. */
export function BackNav({ href, label, confirmLeave = false }: BackTarget) {
  const changed = useRef(false)

  useEffect(() => {
    if (!confirmLeave) return
    const form = document.getElementById('main-content')
    const onChange = () => {
      changed.current = true
    }
    form?.addEventListener('input', onChange)
    return () => form?.removeEventListener('input', onChange)
  }, [confirmLeave])

  function handleClick(event: MouseEvent) {
    // Abrirlo en otra pestaña no cierra el formulario.
    if (event.metaKey || event.ctrlKey || event.shiftKey || !changed.current) return
    if (!window.confirm('Tienes cambios sin guardar. ¿Salir y perderlos?')) event.preventDefault()
  }

  return (
    <nav aria-label="Volver" className="mb-5 flex flex-wrap gap-2">
      <Link href={href} className={LINK_CLASS} id="back-link" onClick={handleClick}>
        <ArrowLeft size={16} />
        {label}
      </Link>
      <Link href="/dashboard" className={LINK_CLASS} id="home-link" onClick={handleClick}>
        <House size={16} />
        Inicio
      </Link>
    </nav>
  )
}
