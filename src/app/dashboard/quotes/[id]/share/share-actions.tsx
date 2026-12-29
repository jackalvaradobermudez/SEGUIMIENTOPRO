'use client'

import { useState } from 'react'
import { FileDown, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { setQuoteStatusAction } from '@/app/dashboard/quotes/actions'
import { QuoteStatusButton } from '@/components/quotes/quote-status-button'
import { Button } from '@/components/ui/button'
import type { QuotePdfData } from '@/lib/pdf/quote'
import { buildWhatsAppUrl } from '@/lib/utils'

export function ShareActions({
  quoteId,
  sent,
  expired,
  phone,
  message,
  pdf,
}: {
  quoteId: string
  sent: boolean
  expired: boolean
  phone: string | null
  message: string
  pdf: QuotePdfData
}) {
  const [loading, setLoading] = useState(false)

  async function handleWhatsApp() {
    if (sent) return
    const result = await setQuoteStatusAction(quoteId, 'sent')
    if (result.error) toast.error(result.error)
  }

  async function handleDownload() {
    setLoading(true)
    try {
      const { generateQuotePdf } = await import('@/lib/pdf/quote')
      await generateQuotePdf(pdf)
    } catch {
      toast.error('No se pudo crear el PDF. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {!expired && (
        <>
          <Button
            className="h-11 w-full"
            nativeButton={false}
            id="quote-whatsapp"
            onClick={handleWhatsApp}
            render={<a href={buildWhatsAppUrl(phone ?? '', message)} target="_blank" rel="noopener noreferrer" />}
          >
            <MessageCircle /> Abrir WhatsApp con el mensaje
          </Button>
          {!phone && (
            <p className="text-sm text-[var(--text-secondary)]">
              Este cliente no tiene teléfono guardado: WhatsApp te pedirá elegir el contacto.
            </p>
          )}
        </>
      )}
      <Button variant="outline" className="h-11 w-full" onClick={handleDownload} disabled={loading} id="quote-pdf">
        <FileDown /> {loading ? 'Generando...' : 'Descargar PDF'}
      </Button>
      {!sent && !expired && (
        <QuoteStatusButton quoteId={quoteId} status="sent" label="Ya la envié por otro medio" done="Cotización marcada como enviada" />
      )}
    </div>
  )
}
