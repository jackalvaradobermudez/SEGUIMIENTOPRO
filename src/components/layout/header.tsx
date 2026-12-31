'use client'

import { ChevronDown, Plus, ShoppingCart, ClipboardList, Truck, Users, Menu } from 'lucide-react'
import Link from 'next/link'
import { useState, useRef, useEffect } from 'react'
import { User } from '@supabase/supabase-js'
import { NotificationsDropdown } from '@/components/layout/notifications-dropdown'
import GlobalSearch from '@/components/layout/global-search'
import { useSidebar } from '@/components/layout/sidebar-provider'

interface HeaderProps {
  user: User | null
  isLeader: boolean
}

export default function Header({ user, isLeader }: HeaderProps) {
  const [isQuickMenuOpen, setIsQuickMenuOpen] = useState(false)
  const quickMenuRef = useRef<HTMLDivElement>(null)
  const { toggleMobileSidebar } = useSidebar()

  const initials = user?.email
    ? user.email.slice(0, 2).toUpperCase()
    : 'SP'

  const userName = user?.user_metadata?.full_name ?? user?.email?.split('@')[0] ?? 'Usuario'

  // Cerrar menú interactivo al hacer clic fuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (quickMenuRef.current && !quickMenuRef.current.contains(event.target as Node)) {
        setIsQuickMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <header className="dashboard-header flex h-16 items-center justify-between gap-3 px-4 md:h-[88px] md:px-9 bg-[#0B1120]/90 border-b border-white/5">
      {/* Left: Menú móvil + Avatar + Name */}
      <div className="flex items-center gap-4">
        <button
          onClick={toggleMobileSidebar}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 md:hidden"
          aria-label="Abrir menú"
        >
          <Menu size={18} />
        </button>
        <div className="hidden h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sm font-bold text-white shadow-sm flex-shrink-0 md:flex">
          {initials}
        </div>
        <div className="hidden items-center md:flex">
          <span className="text-[15px] font-semibold text-white tracking-tight">{userName}</span>
        </div>
      </div>

      {/* Center: Search */}
      <GlobalSearch isLeader={isLeader} />

      {/* Right: CTA Creación Rápida + Notificaciones */}
      <div className="flex items-center gap-2 md:gap-4">
        {/* Menú de Creación Rápida */}
        <div className="relative" ref={quickMenuRef}>
          <button
            onClick={() => setIsQuickMenuOpen(!isQuickMenuOpen)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--brand-500)] px-3 text-sm font-medium text-white shadow-sm transition-all hover:bg-[var(--brand-600)] cursor-pointer sm:px-4"
          >
            <Plus size={16} />
            <span>Crear</span>
            <ChevronDown size={14} className={`opacity-70 transition-transform duration-200 ${isQuickMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isQuickMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-2xl backdrop-blur-md z-50">
              <Link
                href="/dashboard/sales/new"
                onClick={() => setIsQuickMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-slate-50 hover:text-[var(--brand-700)] transition-colors"
              >
                <ShoppingCart size={15} className="text-[#2563FF]" />
                <span>Nueva venta</span>
              </Link>
              <Link
                href="/dashboard/quotes/new"
                onClick={() => setIsQuickMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-slate-50 hover:text-[var(--brand-700)] transition-colors"
              >
                <ClipboardList size={15} className="text-violet-500" />
                <span>Nueva cotización</span>
              </Link>
              <Link
                href="/dashboard/clients/new"
                onClick={() => setIsQuickMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-slate-50 hover:text-[var(--brand-700)] transition-colors"
              >
                <Users size={15} className="text-emerald-400" />
                <span>Nuevo cliente</span>
              </Link>
              <Link
                href="/dashboard/products/new"
                onClick={() => setIsQuickMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-slate-50 hover:text-[var(--brand-700)] transition-colors"
              >
                <Plus size={15} className="text-sky-400" />
                <span>Nuevo producto</span>
              </Link>
              <Link
                href="/dashboard/orders/new"
                onClick={() => setIsQuickMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-slate-50 hover:text-[var(--brand-700)] transition-colors"
              >
                <Truck size={15} className="text-amber-500" />
                <span>Nuevo pedido a la compañía</span>
              </Link>
            </div>
          )}
        </div>

        {/* Notificaciones */}
        <NotificationsDropdown />
      </div>
    </header>
  )
}
