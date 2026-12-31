import type { createClient } from '@/lib/supabase/client'
import { saveDocumentAction } from '@/app/dashboard/documents/actions'
import { attachInvoiceAction } from '@/app/dashboard/orders/actions'

/** Guarda la factura en Documentos y la une al pedido. Devuelve el error, o null si salió bien. */
export async function uploadInvoice(
  supabase: ReturnType<typeof createClient>,
  businessId: string,
  orderId: string,
  file: File,
): Promise<string | null> {
  const path = `${businessId}/${file.lastModified}-${file.size}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
  // Mismo nombre, fecha y tamaño: es el mismo archivo, que ya estaba subido.
  const { error } = await supabase.storage.from('documents').upload(path, file)
  if (error && !/already exists/i.test(error.message)) return 'No se pudo subir la factura. Intenta de nuevo.'
  const saved = await saveDocumentAction({ filename: file.name, storagePath: path, fileType: 'invoice' })
  if (!saved.id) return saved.error ?? 'No se pudo guardar la factura.'
  return (await attachInvoiceAction(orderId, saved.id)).error ?? null
}
