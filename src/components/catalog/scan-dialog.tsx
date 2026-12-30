'use client'

import { useMemo, useState } from 'react'
import { BarcodeScanner } from '@/components/barcode/barcode-scanner'
import { LinkCode } from '@/components/barcode/link-code'
import { ProductPhoto } from '@/components/products/product-photo'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { findByCode, type BarcodeLink } from '@/lib/barcodes'
import type { CatalogItem } from '@/lib/catalog'
import { MAX_QUANTITY } from '@/lib/catalog-cart'
import { formatCurrency } from '@/lib/utils'
import { useCatalog } from './catalog-provider'
import { QuantityStepper } from './quantity-stepper'
import { StockLabel } from './stock-label'

/** Cada empaque que pasa por la cámara suma una unidad a la selección. */
export function ScanDialog({ onClose }: { onClose: () => void }) {
  const { items, cart, setQuantity, currency, barcodes } = useCatalog()
  // Lo recién enlazado sirve de una vez, sin esperar a que se recargue el catálogo.
  const [added, setAdded] = useState<BarcodeLink[]>([])
  const [last, setLast] = useState<{ id: string; code: string } | null>(null)
  const [unknown, setUnknown] = useState<string | null>(null)

  const products = useMemo(
    () => items.map((item) => ({ ...item, catalogId: item.isCurrent == null ? null : item.id, ids: [item.id, item.productId] })),
    [items],
  )
  const current = last && items.find((i) => i.id === last.id)

  function add(item: CatalogItem, code: string) {
    setLast({ id: item.id, code })
    if (item.isActive) setQuantity(item.id, Math.min((cart[item.id] ?? 0) + 1, MAX_QUANTITY))
  }

  function handleCode(code: string) {
    const item = findByCode(code, [...added, ...barcodes], products)
    if (item) add(item, code)
    else setUnknown(code)
  }

  /** Vuelve a preguntar de quién es el código; la lectura equivocada no queda sumada. */
  function handleWrong() {
    if (!last) return
    setQuantity(last.id, Math.max((cart[last.id] ?? 0) - 1, 0))
    setUnknown(last.code)
    setLast(null)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">Escanear productos</DialogTitle>
          <DialogDescription>Cada lectura suma una unidad a tu selección. Luego elige Pedir, Vender o Cotizar.</DialogDescription>
        </DialogHeader>

        {unknown && (
          <LinkCode
            key={unknown}
            code={unknown}
            products={products}
            onCancel={() => setUnknown(null)}
            onLinked={(item, link) => {
              setAdded((prev) => [link, ...prev])
              setUnknown(null)
              add(item, link.code)
            }}
          />
        )}
        {/* La cámara sigue abierta mientras elige: cerrarla haría que el iPhone vuelva a pedir permiso. */}
        <div className={unknown ? 'hidden' : 'contents'}>
          <BarcodeScanner onCode={handleCode} paused={unknown != null} />
            <div aria-live="polite" id="last-scan">
              {current && last && (
                <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] p-3">
                  <div className="flex items-center gap-3">
                    <ProductPhoto src={current.photo} className="size-14 rounded-lg" />
                    <div className="min-w-0 text-sm">
                      <p className="font-semibold leading-tight">{current.name}</p>
                      <p className="tabular-nums">
                        {formatCurrency(current.price, currency)} · <StockLabel item={current} />
                      </p>
                      <button type="button" className="text-xs text-primary underline" onClick={handleWrong}>
                        No es este producto
                      </button>
                    </div>
                  </div>
                  <QuantityStepper item={current} name={current.name} className="w-full" />
                </div>
              )}
            </div>
            <Button className="h-11" onClick={onClose} id="scan-done">
              Listo
            </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
