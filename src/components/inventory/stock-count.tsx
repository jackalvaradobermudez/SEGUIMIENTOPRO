'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ScanBarcode } from 'lucide-react'
import { toast } from 'sonner'
import { reconcileCountsAction } from '@/app/dashboard/inventory/actions'
import { BarcodeScanner } from '@/components/barcode/barcode-scanner'
import { LinkCode, type LinkableProduct } from '@/components/barcode/link-code'
import { ProductPhoto } from '@/components/products/product-photo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { findByCode, type BarcodeLink } from '@/lib/barcodes'
import { MAX_LINES, MAX_QUANTITY } from '@/lib/catalog-cart'
import { saveCart, useCatalogCart } from '@/lib/use-catalog-cart'

type CountProduct = LinkableProduct & { productId: string; ids: (string | null)[]; stock: number }

function difference(counted: number, stock: number) {
  if (counted === stock) return { text: 'Coincide', color: 'text-emerald-700' }
  const units = Math.abs(counted - stock)
  return counted > stock ? { text: `Sobran ${units}`, color: 'text-amber-700' } : { text: `Faltan ${units}`, color: 'text-red-700' }
}

/** Conteo físico con la cámara. Se guarda en el teléfono hasta que se aplica. */
export function StockCount({ businessId, products, barcodes }: { businessId: string; products: CountProduct[]; barcodes: BarcodeLink[] }) {
  const router = useRouter()
  const storageKey = `conteo:${businessId}`
  const counts = useCatalogCart(storageKey)
  const [scanning, setScanning] = useState(false)
  const [added, setAdded] = useState<BarcodeLink[]>([])
  const [unknown, setUnknown] = useState<string | null>(null)
  const [lastId, setLastId] = useState('')
  const [saving, startSaving] = useTransition()

  // Lo último que se escaneó va arriba.
  const counted = useMemo(
    () => products.filter((p) => counts[p.productId]).sort((a, b) => Number(b.productId === lastId) - Number(a.productId === lastId)),
    [products, counts, lastId],
  )
  const units = counted.reduce((sum, p) => sum + counts[p.productId], 0)
  const changes = counted.filter((p) => counts[p.productId] !== p.stock).length

  function setCount(id: string, quantity: number) {
    if (!counts[id] && Object.keys(counts).length >= MAX_LINES) {
      toast.error(`Aplica este conteo antes de seguir: caben ${MAX_LINES} productos a la vez.`)
      return
    }
    const next = { ...counts }
    if (quantity > 0) next[id] = Math.min(quantity, MAX_QUANTITY)
    else delete next[id]
    saveCart(storageKey, next)
  }

  function addOne(product: CountProduct) {
    setLastId(product.productId)
    setCount(product.productId, (counts[product.productId] ?? 0) + 1)
  }

  function handleCode(code: string) {
    const product = findByCode(code, [...added, ...barcodes], products)
    if (product) addOne(product)
    else setUnknown(code)
  }

  function handleApply() {
    startSaving(async () => {
      const result = await reconcileCountsAction(counted.map((p) => ({ productId: p.productId, counted: counts[p.productId] })))
      if (result.error !== undefined) {
        toast.error(result.error)
        return
      }
      saveCart(storageKey, {})
      setScanning(false)
      toast.success(result.adjusted === 0 ? 'Todo coincide con lo registrado' : result.adjusted === 1 ? '1 producto ajustado' : `${result.adjusted} productos ajustados`)
      router.refresh()
    })
  }

  return (
    <div className="grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        {unknown && (
          <LinkCode
            key={unknown}
            code={unknown}
            products={products}
            onCancel={() => setUnknown(null)}
            onLinked={(product, link) => {
              setAdded((prev) => [link, ...prev])
              setUnknown(null)
              addOne(product)
            }}
          />
        )}
        {scanning ? (
          <div className={unknown ? 'hidden' : 'contents'}>
            <BarcodeScanner onCode={handleCode} paused={unknown != null || saving} />
            <Button variant="outline" className="h-10" onClick={() => setScanning(false)}>
              Cerrar la cámara
            </Button>
          </div>
        ) : (
          <Button className="h-12 text-base" onClick={() => setScanning(true)} id="start-count">
            <ScanBarcode /> {counted.length > 0 ? 'Seguir escaneando' : 'Empezar a escanear'}
          </Button>
        )}
        <p className="text-sm text-[var(--text-secondary)]">Lo que no escanees no cambia. Solo aparecen los productos que controlan existencias.</p>
      </div>

      <section className="flex flex-col gap-3" id="count-list" aria-label="Contado">
        <p className="font-semibold" aria-live="polite">
          {units === 0 ? 'Aún no has contado nada' : `${units === 1 ? '1 unidad' : `${units} unidades`} de ${counted.length === 1 ? '1 producto' : `${counted.length} productos`}`}
        </p>
        {counted.length > 0 && (
          <>
            <ul className="flex flex-col divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-white px-4">
              {counted.map((p) => {
                const { text, color } = difference(counts[p.productId], p.stock)
                return (
                  <li key={p.productId} className="flex items-center gap-3 py-3 text-sm">
                    <ProductPhoto src={p.photo} className="size-11 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="leading-tight">{p.name}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Registradas: {p.stock} · <span className={`font-semibold ${color}`}>{text}</span>
                      </p>
                    </div>
                    <Input
                      // Se vuelve a crear al escanear, para mostrar la cantidad nueva.
                      key={counts[p.productId]}
                      type="text"
                      inputMode="numeric"
                      defaultValue={counts[p.productId]}
                      aria-label={`Contadas de ${p.name}`}
                      className="h-10 w-16 text-center text-base tabular-nums"
                      onFocus={(e) => e.target.select()}
                      onBlur={(e) => {
                        const next = Number(e.target.value)
                        if (e.target.value.trim() && Number.isInteger(next) && next >= 0) setCount(p.productId, next)
                        else e.target.value = String(counts[p.productId])
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur()
                      }}
                    />
                  </li>
                )
              })}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button className="h-11 px-5" disabled={saving} onClick={handleApply} id="apply-count">
                {saving ? 'Ajustando…' : changes === 0 ? 'Terminar: todo coincide' : `Ajustar ${changes === 1 ? '1 producto' : `${changes} productos`}`}
              </Button>
              <Button variant="ghost" className="h-11" disabled={saving} onClick={() => saveCart(storageKey, {})}>
                Borrar el conteo
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
