'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { LayoutGrid, Loader2, Package, Search, ShoppingCart, User, X } from 'lucide-react'
import { searchGlobalAction, type GlobalSearchResult } from '@/app/dashboard/search/actions'
import { searchScreens } from '@/lib/navigation'

export default function GlobalSearch({ isLeader }: { isLeader: boolean }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GlobalSearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const screens = searchScreens(query, isLeader)

  function close() {
    setOpen(false)
    setQuery('')
  }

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
    <div ref={containerRef} className="ml-auto md:relative md:ml-0 md:w-[320px] lg:w-[360px]">
      <button
        type="button"
        id="open-search"
        aria-label="Buscar"
        onClick={() => {
          setOpen(true)
          setTimeout(() => inputRef.current?.focus(), 0)
        }}
        className="flex size-10 cursor-pointer items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 md:hidden"
      >
        <Search size={20} />
      </button>
      {/* En el celular la búsqueda abierta ocupa toda la barra. */}
      <div className={`${open ? 'flex' : 'hidden'} absolute inset-0 z-50 items-center gap-2 bg-[#0B1120] px-4 md:static md:block md:bg-transparent md:px-0`}>
      <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 transition-all duration-200 focus-within:border-white/20 focus-within:bg-white/10">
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
          className="min-w-0 flex-1 bg-transparent text-base md:text-sm text-white placeholder:text-slate-500 outline-none"
        />
        <div className="hidden items-center gap-1 rounded-md border md:flex border-white/10 bg-black/20 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
          <span>⌘</span>
          <span>K</span>
        </div>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar la búsqueda"
        className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 md:hidden"
      >
        <X size={20} />
      </button>
      </div>

      {open && (
        <div className="absolute left-4 right-4 top-[60px] z-50 md:left-0 md:right-0 md:top-11 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
          <div className="max-h-80 overflow-y-auto p-1.5">
            {screens.map((screen) => (
              <Link
                key={screen.href}
                href={screen.href}
                onClick={close}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-slate-50"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF4FF] text-[#2563FF]">
                  <LayoutGrid size={15} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-slate-800">{screen.label}</span>
                  <span className="block truncate text-xs text-slate-500">Ir a {screen.section}</span>
                </span>
              </Link>
            ))}

            {loading && (
              <p className="flex items-center gap-2 px-3 py-2.5 text-sm text-slate-400">
                <Loader2 size={14} className="animate-spin" /> Buscando…
              </p>
            )}

            {!loading && query.trim().length < 2 && (
              <p className="px-3 py-2.5 text-sm text-slate-400">Escribe al menos 2 letras para buscar…</p>
            )}

            {!loading && query.trim().length >= 2 && results.length === 0 && screens.length === 0 && (
              <p className="px-3 py-2.5 text-sm text-slate-400">Sin resultados para “{query}”.</p>
            )}

            {!loading &&
              results.map((r) => (
                <Link
                  key={`${r.type}-${r.id}`}
                  href={r.href}
                  onClick={close}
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
