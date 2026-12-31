'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { sectionOf, tabsFor } from '@/lib/navigation'

/** Las pantallas hermanas de una sección, encima del título. */
export function SectionTabs({ isLeader }: { isLeader: boolean }) {
  const pathname = usePathname()
  const activeRef = useRef<HTMLAnchorElement>(null)
  const tabs = tabsFor(pathname, isLeader)

  // En el celular la fila se desliza: la pestaña abierta siempre queda a la vista.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [pathname])

  if (tabs.length < 2) return null

  return (
    <nav
      aria-label={sectionOf(pathname)?.label}
      id="section-tabs"
      className="-mx-4 mb-5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:mb-6 md:px-0"
    >
      <div className="flex w-max gap-1 rounded-xl bg-slate-200/60 p-1">
        {tabs.map((tab) => {
          const active = tab.href === pathname
          return (
            <Link
              key={tab.href}
              ref={active ? activeRef : undefined}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`flex h-10 items-center rounded-lg px-3.5 text-sm md:px-4 whitespace-nowrap transition-colors ${
                active ? 'bg-white font-semibold text-slate-900 shadow-sm' : 'font-medium text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
