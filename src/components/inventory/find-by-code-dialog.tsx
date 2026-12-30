'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BarcodeScanner } from '@/components/barcode/barcode-scanner'
import { LinkCode } from '@/components/barcode/link-code'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { findByCode, type BarcodeLink } from '@/lib/barcodes'
import type { InventoryItem } from '@/lib/inventory'

/** Escanea un empaque y abre su producto. */
export function FindByCodeDialog({
  items,
  barcodes,
  onClose,
}: {
  items: (InventoryItem & { catalogId: string | null })[]
  barcodes: BarcodeLink[]
  onClose: () => void
}) {
  const router = useRouter()
  const [unknown, setUnknown] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const products = useMemo(() => items.map((item) => ({ ...item, productId: item.id, ids: [item.id, item.catalogId] })), [items])

  function open(id: string) {
    setOpening(true)
    router.push(`/dashboard/inventory/${id}`)
  }

  function handleCode(code: string) {
    const product = findByCode(code, barcodes, products)
    if (product) open(product.id)
    else setUnknown(code)
  }

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">Buscar con el código</DialogTitle>
          <DialogDescription>{opening ? 'Abriendo el producto…' : 'Escanea el empaque y te mostramos ese producto.'}</DialogDescription>
        </DialogHeader>
        {unknown && (
          <LinkCode key={unknown} code={unknown} products={products} onCancel={() => setUnknown(null)} onLinked={(product) => open(product.id)} />
        )}
        <div className={unknown ? 'hidden' : 'contents'}>
          <BarcodeScanner onCode={handleCode} paused={unknown != null || opening} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
