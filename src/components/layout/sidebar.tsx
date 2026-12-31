'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Crown, LogOut, ChevronLeft, ChevronRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useSidebar } from '@/components/layout/sidebar-provider'
import { SECTION_ICONS } from '@/components/layout/section-icons'
import { SECTIONS, sectionOf, visibleTabs } from '@/lib/navigation'
import { formatDate } from '@/lib/utils'
import { trialDaysLabel } from '@/lib/trial'

export default function Sidebar({
  plan,
  planExpiresAt,
  showUnit,
  trialDaysLeft,
}: {
  plan: string
  planExpiresAt: string | null
  showUnit: boolean
  trialDaysLeft: number | null
}) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const { isCollapsed, toggleSidebar, isMobileOpen, closeMobileSidebar } = useSidebar()

  const current = sectionOf(pathname)?.key

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <>
      {/* Backdrop móvil */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden transition-opacity"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}
      <aside
        style={{ width: isCollapsed ? '80px' : '260px' }}
        className={`fixed left-0 top-0 z-50 flex h-screen flex-col justify-between bg-plum py-6 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${
          !isCollapsed ? 'px-4' : 'px-3'
        } overflow-hidden`}
      >
        {/* Botón Toggle Flotante */}
        <button
          onClick={toggleSidebar}
          className="absolute -right-3.5 top-12 z-50 hidden h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition-all duration-300 hover:scale-105 hover:bg-slate-50 hover:text-brand-500 cursor-pointer md:flex"
          aria-label={isCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
        >
          {isCollapsed ? <ChevronRight size={14} strokeWidth={2.5} /> : <ChevronLeft size={14} strokeWidth={2.5} />}
        </button>

        <div>
          {/* Logo (Brand Guidelines) */}
          <div className={`mb-8 flex items-center ${!isCollapsed ? 'gap-2 px-2' : 'justify-center'}`}>
            <div className="flex h-9 w-9 items-center justify-center flex-shrink-0">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="12" cy="12" r="9" stroke="white" strokeWidth="2.5"/>
                <path d="M8.5 12L11 14.5L16 9" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            {!isCollapsed && (
              <span className="font-display text-[17px] font-bold tracking-tight text-white transition-opacity duration-300">
                SEGUIMIENTO <span className="text-[#F9C9DE]">PRO</span>
              </span>
            )}
          </div>

          {/* Nav */}
          <nav className="flex flex-col gap-1 w-full">
            {SECTIONS.map((section) => {
              const active = section.key === current
              const Icon = SECTION_ICONS[section.key]
              return (
                <Link
                  key={section.key}
                  href={visibleTabs(section, showUnit)[0].href}
                  onClick={closeMobileSidebar}
                  aria-current={active ? 'true' : undefined}
                  className={`group relative flex h-11 items-center rounded-lg transition-all duration-200 ${
                    !isCollapsed ? 'gap-3 px-3 w-full' : 'justify-center px-0 w-full'
                  } ${
                    active
                      ? 'bg-white text-[#BE3171] font-semibold'
                      : 'text-white/90 hover:bg-white/10 hover:text-white font-medium'
                  } text-[15px] ${section.key === 'business' ? 'mt-4' : ''}`}
                  title={isCollapsed ? section.label : undefined}
                >
                  <Icon
                    size={20}
                    strokeWidth={active ? 2.5 : 2}
                    className={`${active ? 'text-[#BE3171]' : 'text-white/75 group-hover:text-white'} transition-colors flex-shrink-0`}
                  />
                  {!isCollapsed && <span className="flex-1 truncate">{section.label}</span>}
                </Link>
              )
            })}
          </nav>
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-3 w-full">
          {/* Plan card */}
          {!isCollapsed && (
            <Link
              href="/dashboard/settings"
              onClick={closeMobileSidebar}
              className="overflow-hidden rounded-xl bg-white/10 transition-all duration-300 hover:bg-white/15"
            >
              <div className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
                    <Crown size={16} className="text-[#F9C9DE]" strokeWidth={2.5} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{plan === 'pro' ? 'Plan PRO' : 'Plan Gratis'}</p>
                    <p className="flex items-center gap-1.5 text-xs text-white/85 mt-0.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${plan === 'pro' ? 'bg-green-400' : 'bg-white/60'}`} />
                      {trialDaysLeft != null
                        ? trialDaysLabel(trialDaysLeft)
                        : plan === 'pro'
                          ? planExpiresAt ? `Hasta ${formatDate(planExpiresAt)}` : 'Sin vencimiento'
                          : 'Actualiza a PRO'}
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          )}

          {/* Logout */}
          <button
            onClick={handleLogout}
            className={`group flex h-10 w-full items-center text-sm font-medium transition-all duration-200 hover:bg-white/10 ${
              !isCollapsed ? 'gap-3 px-3 rounded-lg' : 'justify-center px-0 rounded-lg'
            }`}
            title={isCollapsed ? 'Cerrar sesión' : undefined}
          >
            <LogOut size={18} strokeWidth={2} className="text-white/75 group-hover:text-white transition-colors flex-shrink-0" />
            {!isCollapsed && (
              <span className="text-white/90 group-hover:text-white transition-colors duration-200">
                Cerrar sesión
              </span>
            )}
          </button>
        </div>
      </aside>
    </>
  )
}
