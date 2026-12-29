'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { saveDocumentAction } from '@/app/dashboard/documents/actions'
import { attachInvoiceAction } from '@/app/dashboard/orders/actions'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'

/** Factura en PDF del pedido. Queda guardada también en Documentos. */
export function OrderInvoice({
  orderId,
  businessId,
  invoice,
}: {
  orderId: string
  businessId: string
  invoice: { filename: string; storage_path: string } | null
}) {
  const router = useRouter()
  const supabase = createClient()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function upload(file: File): Promise<string | null> {
    const path = `${businessId}/${file.lastModified}-${file.size}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
    // Mismo nombre, fecha y tamaño: es el mismo archivo, que ya estaba subido.
    const { error } = await supabase.storage.from('documents').upload(path, file)
    if (error && !/already exists/i.test(error.message)) return 'No se pudo subir la factura. Intenta de nuevo.'
    const saved = await saveDocumentAction({ filename: file.name, storagePath: path, fileType: 'invoice' })
    if (!saved.id) return saved.error ?? 'No se pudo guardar la factura.'
    return (await attachInvoiceAction(orderId, saved.id)).error ?? null
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    const error = await upload(file)
    if (error) toast.error(error)
    else toast.success('Factura adjunta')
    if (input.current) input.current.value = ''
    setBusy(false)
    router.refresh()
  }

  async function handleOpen() {
    if (!invoice) return
    setBusy(true)
    const { data, error } = await supabase.storage
      .from('documents')
      .createSignedUrl(invoice.storage_path, 60, { download: invoice.filename })
    setBusy(false)
    if (error) toast.error('No se pudo abrir la factura. Intenta de nuevo.')
    else window.location.assign(data.signedUrl)
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {invoice ? (
        <Button variant="link" className="h-auto max-w-full p-0 text-left whitespace-normal" onClick={handleOpen} disabled={busy} id="open-invoice">
          <span className="break-all">{invoice.filename}</span>
        </Button>
      ) : (
        <p className="text-[var(--text-secondary)]">Adjunta el PDF para tenerlo a mano.</p>
      )}
      <input
        ref={input}
        type="file"
        accept="application/pdf"
        className="hidden"
        aria-label="Factura en PDF"
        onChange={(event) => handleFile(event.target.files?.[0])}
      />
      <Button variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()} id="attach-invoice">
        {busy ? 'Un momento...' : invoice ? 'Cambiar factura' : 'Adjuntar factura'}
      </Button>
    </div>
  )
}
