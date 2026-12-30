'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2, Package, Search, ShoppingCart, User } from 'lucide-react'
import { searchGlobalAction, type GlobalSearchResult } from '@/app/dashboard/search/actions'

export default function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GlobalSearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Búsqueda con debounce
  useEffect(() => {
    const q = query.trim()
    const timer = setTimeout(async () => {
      if (q.length < 2) {
        setResults([])
        setLoading(false)
        return
      }
      setLoading(true)
      const { results } = await searchGlobalAction(q)
      setResults(results)
      setLoading(false)
    }, 200)
    return () => clearTimeout(timer)
  }, [query])

  // Atajo ⌘K / Ctrl+K y Escape
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(true)
        setTimeout(() => inputRef.current?.focus(), 0)
      }
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  // Cerrar al hacer clic fuera
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div ref={containerRef} className="relative hidden w-[320px] md:block lg:w-[360px]">
      <div className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 transition-all duration-200 focus-within:border-white/20 focus-within:bg-white/10">
        <Search size={16} className="text-slate-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder="Buscar clientes, ventas, productos..."
          className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
        />
        <div className="flex items-center gap-1 rounded-md border border-white/10 bg-black/20 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
          <span>⌘</span>
          <span>K</span>
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
          <div className="max-h-80 overflow-y-auto p-1.5">
            {loading && (
              <p className="flex items-center gap-2 px-3 py-2.5 text-sm text-slate-400">
                <Loader2 size={14} className="animate-spin" /> Buscando…
              </p>
            )}

            {!loading && query.trim().length < 2 && (
              <p className="px-3 py-2.5 text-sm text-slate-400">Escribe al menos 2 letras para buscar…</p>
            )}

            {!loading && query.trim().length >= 2 && results.length === 0 && (
              <p className="px-3 py-2.5 text-sm text-slate-400">Sin resultados para “{query}”.</p>
            )}

            {!loading &&
              results.map((r) => (
                <Link
                  key={`${r.type}-${r.id}`}
                  href={r.href}
                  onClick={() => {
                    setOpen(false)
                    setQuery('')
                  }}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-slate-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    {r.type === 'client' ? <User size={15} /> : r.type === 'product' ? <Package size={15} /> : <ShoppingCart size={15} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-slate-800">{r.title}</span>
                    <span className="block truncate text-xs text-slate-400">{r.subtitle}</span>
                  </span>
                </Link>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}
