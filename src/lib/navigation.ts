import { normalizeText } from '@/lib/product-search'

export type NavTab = { href: string; label: string; keywords?: string; leadersOnly?: boolean }
export type SectionKey = 'home' | 'clients' | 'sales' | 'collections' | 'products' | 'business' | 'settings'
export type NavSection = { key: SectionKey; label: string; tabs: NavTab[] }

/** Todas las pantallas de la app. Cada sección es una entrada del menú y sus pantallas son pestañas. */
export const SECTIONS: NavSection[] = [
  {
    key: 'home',
    label: 'Inicio',
    tabs: [
      { href: '/dashboard', label: 'Resumen', keywords: 'dashboard panel inicio' },
      { href: '/dashboard/calendar', label: 'Calendario', keywords: 'agenda cumpleaños recordatorios' },
    ],
  },
  {
    key: 'clients',
    label: 'Clientes',
    tabs: [
      { href: '/dashboard/clients', label: 'Todos', keywords: 'clientes clientas' },
      { href: '/dashboard/repurchases', label: 'Por recomprar', keywords: 'recompras reposicion' },
      { href: '/dashboard/clients/groups', label: 'Grupos', keywords: 'grupos de clientes' },
    ],
  },
  {
    key: 'sales',
    label: 'Ventas',
    tabs: [
      { href: '/dashboard/sales', label: 'Ventas', keywords: 'borradores facturas' },
      { href: '/dashboard/quotes', label: 'Cotizaciones', keywords: 'presupuestos solicitudes' },
    ],
  },
  {
    key: 'collections',
    label: 'Cobros',
    tabs: [
      { href: '/dashboard/collections', label: 'Por cobrar', keywords: 'cobros deudas whatsapp' },
      { href: '/dashboard/pipeline', label: 'Por etapa', keywords: 'pipeline cobros' },
      { href: '/dashboard/collections/aging', label: 'Por antigüedad', keywords: 'cartera por edades vencida' },
    ],
  },
  {
    key: 'products',
    label: 'Productos',
    tabs: [
      { href: '/dashboard/inventory', label: 'Inventario', keywords: 'existencias stock productos' },
      { href: '/dashboard/catalog', label: 'Catálogo', keywords: 'lista compañia productos' },
      { href: '/dashboard/orders', label: 'Pedidos', keywords: 'compras compañia pdf puntos' },
      { href: '/dashboard/products', label: 'Precios', keywords: 'costos productos margen fotos' },
    ],
  },
  {
    key: 'business',
    label: 'Mi negocio',
    tabs: [
      { href: '/dashboard/unit', label: 'Mi unidad', keywords: 'equipo directora consultoras', leadersOnly: true },
      { href: '/dashboard/reports', label: 'Reportes', keywords: 'estadisticas exportar' },
      { href: '/dashboard/documents', label: 'Documentos', keywords: 'facturas archivos' },
    ],
  },
  {
    key: 'settings',
    label: 'Configuración',
    tabs: [
      { href: '/dashboard/settings', label: 'Configuración', keywords: 'ajustes plan cuenta contraseña metas' },
      { href: '/dashboard/career', label: 'Perfil de consultora', keywords: 'rango estatus mary kay' },
    ],
  },
]

/** La sección a la que pertenece una pantalla, también las internas (una ficha, un formulario). */
export function sectionOf(pathname: string): NavSection | null {
  let best: { section: NavSection; length: number } | null = null
  for (const section of SECTIONS) {
    for (const { href } of section.tabs) {
      const inside = pathname === href || (href !== '/dashboard' && pathname.startsWith(`${href}/`))
      if (inside && href.length > (best?.length ?? 0)) best = { section, length: href.length }
    }
  }
  return best?.section ?? null
}

/** Las pestañas que se muestran en una pantalla principal. En las internas no hay: tienen su botón de volver. */
export function tabsFor(pathname: string, isLeader: boolean): NavTab[] {
  const section = sectionOf(pathname)
  // El perfil se abre desde Configuración y tiene su botón de volver.
  if (!section || section.key === 'settings' || !section.tabs.some((t) => t.href === pathname)) return []
  return visibleTabs(section, isLeader)
}

export function visibleTabs(section: NavSection, isLeader: boolean): NavTab[] {
  return section.tabs.filter((tab) => isLeader || !tab.leadersOnly)
}

/** Pantallas cuyo nombre, sección o palabra conocida coincide con lo escrito. */
export function searchScreens(query: string, isLeader: boolean): { href: string; label: string; section: string }[] {
  const q = normalizeText(query.trim())
  if (q.length < 2) return []
  return SECTIONS.flatMap((section) =>
    visibleTabs(section, isLeader)
      .filter((tab) => {
        const words = normalizeText(`${tab.label} ${tab.keywords ?? ''}`)
        return words.startsWith(q) || words.includes(` ${q}`)
      })
      .map((tab) => ({ href: tab.href, label: tab.label, section: section.label })),
  ).slice(0, 4)
}
