'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Package, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { groupLines } from '@/lib/product-lines'
import { searchProducts } from '@/lib/product-search'
import type { PublicProduct } from '@/lib/public-catalog'
import { saveCart, useCatalogCart } from '@/lib/use-catalog-cart'
import { formatCurrency } from '@/lib/utils'
import { PublicLineCard } from './public-line-card'
import { RequestDialog } from './request-dialog'

const PAGE_SIZE = 40

type Props = {
  slug: string
  business: { name: string; description: string | null }
  currency: string
  whatsapp: string | null
  products: PublicProduct[]
}

/** Lo que ve la clienta al abrir el enlace: elegir y enviar, sin crear una cuenta. */
export function PublicCatalog({ slug, business, currency, whatsapp, products }: Props) {
  const router = useRouter()
  const cartKey = `publico:${slug}`
  const saved = useCatalogCart(cartKey)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [open, setOpen] = useState(false)

  const categories = useMemo(() => [...new Set(products.flatMap((p) => p.category ?? []))].sort(), [products])
  const lines = useMemo(
    () => groupLines(searchProducts(products.filter((p) => !category || p.category === category), query)),
    [products, category, query],
  )
  // Lo que se agotó desde la última visita sale de la selección.
  const chosen = useMemo(
    () => products.filter((p) => saved[p.id]).map((product) => ({ product, quantity: Math.min(saved[product.id], product.maxQuantity) })),
    [products, saved],
  )
  const units = chosen.reduce((sum, l) => sum + l.quantity, 0)
  const total = chosen.reduce((sum, l) => sum + l.quantity * l.product.price, 0)

  function setQuantity(id: string, quantity: number) {
    const next = Object.fromEntries(chosen.map((l) => [l.product.id, l.quantity]))
    if (quantity > 0) next[id] = quantity
    else delete next[id]
    saveCart(cartKey, next)
  }

  const chip = (active: boolean) =>
    `shrink-0 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
      active ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
    }`

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 pb-36 pt-6 sm:px-6 sm:pt-10">
      <header className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{business.name}</h1>
        {business.description && <p className="mt-1 text-slate-600">{business.description}</p>}
        <p className="mt-2 text-sm text-slate-600">
          Elige lo que te guste y envía tu solicitud. No pagas nada aquí: {business.name} te confirma y coordina contigo la entrega.
        </p>
      </header>

      <div className="sticky top-0 z-20 -mx-4 mb-4 flex flex-col gap-3 bg-slate-50 px-4 py-3 sm:-mx-6 sm:px-6">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setVisible(PAGE_SIZE)
            }}
            placeholder="Buscar producto o tono…"
            aria-label="Buscar en el catálogo"
            className="h-11 w-full rounded-xl border border-slate-200 bg-white !pl-10 pr-4 text-base outline-none focus:border-slate-900"
          />
        </div>
        {categories.length > 1 && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Categoría">
            {['', ...categories].map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => {
                  setCategory(c)
                  setVisible(PAGE_SIZE)
                }}
                className={chip(category === c)}
              >
                {c || 'Todo'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4" id="public-products">
        {lines.slice(0, visible).map((line) => (
          <PublicLineCard key={line.key} line={line} cart={saved} currency={currency} setQuantity={setQuantity} />
        ))}
      </div>

      {lines.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-16 text-center text-slate-600">
          <Package size={36} className="text-slate-300" aria-hidden />
          <p>{products.length === 0 ? 'Por ahora no hay productos disponibles.' : 'No encontramos ese producto entre lo disponible.'}</p>
          {products.length > 0 && (
            <Button
              variant="outline"
              className="h-10 px-4"
              onClick={() => {
                setQuery('')
                setCategory('')
              }}
            >
              Ver todo
            </Button>
          )}
        </div>
      )}
      {lines.length > visible && (
        <div className="mt-6 text-center">
          <Button variant="outline" className="h-11 px-5" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
            Ver más productos
          </Button>
        </div>
      )}

      <footer className="mt-10 text-center text-xs text-slate-500">
        Precios sujetos a confirmación. Hecho con SeguimientoPro ·{' '}
        <a href="/privacidad" className="underline">
          Privacidad
        </a>
      </footer>

      {units > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
            <p className="text-sm text-slate-600" aria-live="polite">
              <span className="block text-lg font-bold tabular-nums text-slate-900">{formatCurrency(total, currency)}</span>
              {units === 1 ? '1 producto' : `${units} productos`}
            </p>
            <Button className="h-12 px-6 text-base" onClick={() => setOpen(true)} id="open-request">
              Revisar y enviar
            </Button>
          </div>
        </div>
      )}

      <RequestDialog
        open={open}
        onOpenChange={setOpen}
        slug={slug}
        businessName={business.name}
        currency={currency}
        whatsapp={whatsapp}
        chosen={chosen}
        setQuantity={setQuantity}
        onSent={() => saveCart(cartKey, {})}
        onChanged={() => router.refresh()}
      />
    </main>
  )
}
