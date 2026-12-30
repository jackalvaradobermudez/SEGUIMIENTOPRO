'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { parseCart, type Cart } from '@/lib/catalog-cart'

const storageKey = (businessId: string) => `catalog-cart:${businessId}`
// Respaldo cuando el navegador no deja guardar (modo privado o sin espacio).
const memory = new Map<string, string>()
const listeners = new Set<() => void>()

function read(key: string) {
  if (memory.has(key)) return memory.get(key)!
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

export function saveCart(businessId: string, cart: Cart) {
  const key = storageKey(businessId)
  const raw = Object.keys(cart).length > 0 ? JSON.stringify(cart) : ''
  try {
    if (raw) localStorage.setItem(key, raw)
    else localStorage.removeItem(key)
    memory.delete(key)
  } catch {
    memory.set(key, raw)
  }
  listeners.forEach((notify) => notify())
}

/** Vacía la selección y devuelve cómo recuperarla, por si no se pudo guardar. */
export function takeCart(businessId: string) {
  const cart = parseCart(read(storageKey(businessId)))
  saveCart(businessId, {})
  return () => saveCart(businessId, cart)
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  window.addEventListener('storage', notify)
  return () => {
    listeners.delete(notify)
    window.removeEventListener('storage', notify)
  }
}

/** La selección se conserva al cambiar de pantalla o cerrar la app. */
export function useCatalogCart(businessId: string): Cart {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(storageKey(businessId)),
    () => '',
  )
  return useMemo(() => parseCart(raw), [raw])
}
