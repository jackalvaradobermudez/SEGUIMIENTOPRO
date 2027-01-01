'use client'

import { useRef, useState } from 'react'
import { Camera, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { setProductPhotoAction } from '@/app/dashboard/products/actions'
import { uploadProductPhoto } from '@/lib/upload-product-photo'

/** Agrega la foto que le falta a un producto sin abrir su formulario. */
export function QuickPhotoButton({
  productId,
  productName,
  businessId,
  onSaved,
}: {
  productId: string
  productName: string
  businessId: string
  onSaved: (url: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)

  async function handleFile(file: File) {
    setSaving(true)
    try {
      const uploaded = await uploadProductPhoto(file, businessId)
      const result = 'error' in uploaded ? uploaded : await setProductPhotoAction(productId, uploaded.url)
      if ('error' in result) {
        toast.error(result.error)
        return
      }
      if ('url' in uploaded) onSaved(uploaded.url)
      toast.success('Foto agregada')
    } catch {
      toast.error('No se pudo guardar la foto. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void handleFile(file)
        }}
      />
      <button
        type="button"
        disabled={saving}
        onClick={() => input.current?.click()}
        aria-label={`Agregar foto de ${productName}`}
        title="Agregar foto"
        className="flex h-16 w-14 shrink-0 cursor-pointer items-center justify-center rounded-[14px] border border-dashed border-slate-300 bg-slate-50 text-slate-500 transition-colors hover:border-[var(--brand-500)] hover:text-[var(--brand-700)] disabled:cursor-wait"
      >
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
      </button>
    </>
  )
}
