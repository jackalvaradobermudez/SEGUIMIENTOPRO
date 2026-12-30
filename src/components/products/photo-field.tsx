'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { ProductPhoto } from '@/components/products/product-photo'
import { Button } from '@/components/ui/button'

/** Foto del producto en el formulario. Se sube al guardar, no al elegirla. */
export function PhotoField({
  ownPhoto,
  catalogPhoto,
  file,
  removed,
  onPick,
  onRemove,
}: {
  ownPhoto: string | null
  catalogPhoto: string | null
  file: File | null
  removed: boolean
  onPick: (file: File) => void
  onRemove: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  const hasOwn = !!file || (!!ownPhoto && !removed)
  const src = file ? preview : removed ? catalogPhoto : (ownPhoto ?? catalogPhoto)

  return (
    <div className="flex items-center gap-4">
      <ProductPhoto src={src} className="size-24 rounded-xl border border-[var(--border)]" iconSize={32} />
      <div className="flex flex-col items-start gap-2">
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Foto del producto"
          onChange={(event) => {
            const picked = event.target.files?.[0]
            event.target.value = ''
            if (!picked) return
            setPreview(URL.createObjectURL(picked))
            onPick(picked)
          }}
        />
        <Button type="button" variant="outline" size="sm" id="product-photo-pick" onClick={() => input.current?.click()}>
          <Camera className="size-4" />
          {src ? 'Cambiar foto' : 'Agregar foto'}
        </Button>
        {hasOwn && (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            Quitar mi foto
          </Button>
        )}
        <p className="text-xs text-[var(--text-secondary)]">
          {!hasOwn && src ? 'Es la foto del catálogo. Puedes poner la tuya.' : 'Tómala o elígela de tu galería.'}
        </p>
      </div>
    </div>
  )
}
