import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SECTIONS, searchScreens, sectionOf, tabsFor } from './navigation'

describe('sectionOf', () => {
  it('ubica cada pantalla en su sección, también las internas', () => {
    expect(sectionOf('/dashboard')?.key).toBe('home')
    expect(sectionOf('/dashboard/calendar')?.key).toBe('home')
    expect(sectionOf('/dashboard/clients/abc')?.key).toBe('clients')
    expect(sectionOf('/dashboard/repurchases')?.key).toBe('clients')
    expect(sectionOf('/dashboard/orders/new')?.key).toBe('products')
    expect(sectionOf('/dashboard/career')?.key).toBe('settings')
  })

  it('no confunde Inicio con una ruta desconocida', () => {
    expect(sectionOf('/dashboard/otra')).toBeNull()
  })
})

describe('tabsFor', () => {
  it('muestra pestañas en las pantallas principales y no en las internas', () => {
    expect(tabsFor('/dashboard/clients/groups', false).map((t) => t.label)).toEqual(['Todos', 'Por recomprar', 'Grupos'])
    expect(tabsFor('/dashboard/clients/abc', false)).toEqual([])
    expect(tabsFor('/dashboard/settings', false)).toEqual([])
  })

  it('muestra Mi unidad solo a directoras', () => {
    expect(tabsFor('/dashboard/reports', false).map((t) => t.label)).toEqual(['Reportes', 'Documentos'])
    expect(tabsFor('/dashboard/reports', true)[0].label).toBe('Mi unidad')
  })
})

describe('searchScreens', () => {
  it('encuentra pantallas por su nombre nuevo y por el anterior, sin tildes', () => {
    expect(searchScreens('pipeline', false)[0].href).toBe('/dashboard/pipeline')
    expect(searchScreens('recompras', false)[0].href).toBe('/dashboard/repurchases')
    expect(searchScreens('catalogo', false)[0].href).toBe('/dashboard/catalog')
    expect(searchScreens('mi uni', false)).toEqual([])
    expect(searchScreens('a', false)).toEqual([])
  })
})

it('cada pestaña abre una página que existe', () => {
  for (const { href } of SECTIONS.flatMap((s) => s.tabs)) expect(existsSync(`src/app${href}/page.tsx`), href).toBe(true)
})
