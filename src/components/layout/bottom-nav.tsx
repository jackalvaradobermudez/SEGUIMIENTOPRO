'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { SECTION_ICONS } from '@/components/layout/section-icons'
import { SECTIONS, sectionOf, tabsFor } from '@/lib/navigation'

const MAIN = SECTIONS.filter((s) => s.key !== 'business' && s.key !== 'settings')

/** Las cinco secciones de uso diario, al alcance del pulgar. Las pantallas internas usan ese espacio para sus botones. */
export function BottomNav() {
  const pathname = usePathname()
  if (tabsFor(pathname, true).length === 0) return null
  const current = sectionOf(pathname)?.key

  return (
    <>
      <div className="h-20 md:hidden" aria-hidden />
      <nav
        aria-label="Secciones principales"
        id="bottom-nav"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {MAIN.map((section) => {
          const Icon = SECTION_ICONS[section.key]
          const active = section.key === current
          return (
            <Link
              key={section.key}
              href={section.tabs[0].href}
              aria-current={active ? 'true' : undefined}
              className={`flex h-16 flex-col items-center justify-center gap-1 text-xs ${
                active ? 'font-semibold text-[#2563FF]' : 'font-medium text-slate-600'
              }`}
            >
              <Icon size={22} strokeWidth={active ? 2.5 : 2} />
              {section.label}
            </Link>
          )
        })}
      </nav>
    </>
  )
}
