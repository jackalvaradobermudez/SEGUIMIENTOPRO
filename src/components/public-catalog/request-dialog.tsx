'use client'

import { useRef, useState } from 'react'
import { CheckCircle2, MessageCircle } from 'lucide-react'
import { submitCatalogRequestAction } from '@/app/catalogo/[slug]/actions'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { requestMessage, type PublicProduct } from '@/lib/public-catalog'
import { buildWhatsAppUrl, formatCurrency } from '@/lib/utils'
import { Quantity } from './quantity'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  slug: string
  businessName: string
  currency: string
  whatsapp: string | null
  chosen: { product: PublicProduct; quantity: number }[]
  setQuantity: (id: string, quantity: number) => void
  onSent: () => void
  onChanged: () => void
}

const LABEL = 'flex flex-col gap-1.5 text-sm font-medium text-slate-900'

export function RequestDialog({ open, onOpenChange, slug, businessName, currency, whatsapp, chosen, setQuantity, onSent, onChanged }: Props) {
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState<{ number: string; message: string } | null>(null)
  // Reintentar la misma selección no crea otra solicitud; cambiarla sí.
  const attempt = useRef({ key: '', id: '' })
  const total = chosen.reduce((sum, l) => sum + l.quantity * l.product.price, 0)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (field: string) => String(form.get(field) ?? '')
    const items = chosen.map((l) => ({ id: l.product.id, quantity: l.quantity }))
    const key = JSON.stringify([items, text('phone'), text('note')])
    if (attempt.current.key !== key) attempt.current = { key, id: crypto.randomUUID() }

    setSending(true)
    setError('')
    try {
      const result = await submitCatalogRequestAction(slug, {
        requestId: attempt.current.id,
        name: text('name'),
        phone: text('phone'),
        note: text('note'),
        website: text('website'),
        items,
        total,
      })
      if ('error' in result) {
        setError(result.error)
        if (result.changed) onChanged()
        return
      }
      setSent({
        number: result.number,
        message: requestMessage({
          clientName: text('name'),
          number: result.number,
          currency,
          lines: chosen.map((l) => ({ name: l.product.name, quantity: l.quantity, price: l.product.price })),
        }),
      })
      onSent()
    } catch {
      setError('No se pudo enviar. Revisa tu conexión e intenta de nuevo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) {
          setSent(null)
          setError('')
        }
      }}
    >
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        {sent ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center" id="request-sent">
            <CheckCircle2 size={48} className="text-emerald-600" aria-hidden />
            <DialogTitle className="text-xl font-bold">Tu solicitud quedó enviada</DialogTitle>
            <DialogDescription>
              Es la número {sent.number}. {businessName} te va a confirmar los productos y la entrega.
            </DialogDescription>
            {whatsapp && (
              <Button
                className="mt-2 h-12 w-full text-base"
                nativeButton={false}
                id="request-whatsapp"
                render={<a href={buildWhatsAppUrl(whatsapp, sent.message)} target="_blank" rel="noopener noreferrer" />}
              >
                <MessageCircle /> Avisarle por WhatsApp
              </Button>
            )}
            <Button variant="outline" className="h-11 w-full" onClick={() => onOpenChange(false)}>
              Volver al catálogo
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold">Tu solicitud</DialogTitle>
              <DialogDescription>Todavía no pagas nada. {businessName} te confirma por WhatsApp.</DialogDescription>
            </DialogHeader>

            {chosen.length === 0 ? (
              <p className="py-4">No tienes productos elegidos.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-slate-200" id="request-lines">
                {chosen.map(({ product, quantity }) => (
                  <li key={product.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-tight">{product.name}</p>
                      <p className="tabular-nums text-slate-600">{formatCurrency(product.price * quantity, currency)}</p>
                    </div>
                    <div className="w-32 shrink-0">
                      <Quantity
                        name={product.name}
                        quantity={quantity}
                        max={product.maxQuantity}
                        onChange={(next) => setQuantity(product.id, next)}
                      />
                    </div>
                  </li>
                ))}
                <li className="flex justify-between py-3 text-base font-bold tabular-nums">
                  <span>Total</span>
                  <span>{formatCurrency(total, currency)}</span>
                </li>
              </ul>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <label className={LABEL}>
                Tu nombre
                <Input name="name" required minLength={2} maxLength={80} autoComplete="name" className="h-11 text-base" />
              </label>
              <label className={LABEL}>
                Tu WhatsApp
                <Input name="phone" type="tel" required maxLength={30} autoComplete="tel" placeholder="300 123 4567" className="h-11 text-base" />
              </label>
              <label className={LABEL}>
                Nota (opcional)
                <Textarea name="note" maxLength={300} rows={2} placeholder="Un tono, una fecha o la dirección" className="text-base" />
              </label>
              <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
              {error && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">
                  {error}
                </p>
              )}
              <Button type="submit" className="h-12 text-base" disabled={sending || chosen.length === 0} id="send-request">
                {sending ? 'Enviando…' : 'Enviar solicitud'}
              </Button>
              <p className="text-xs text-slate-600">
                Al enviar, autorizas a {businessName} a usar tu nombre y tu teléfono para atender esta solicitud.{' '}
                <a href="/privacidad" target="_blank" className="underline">
                  Privacidad
                </a>
              </p>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
