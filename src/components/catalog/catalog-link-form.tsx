'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Copy, ExternalLink, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { saveCatalogLinkAction } from '@/app/dashboard/settings/catalog-link/actions'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { publicCatalogUrl, shareMessage } from '@/lib/public-catalog'
import { buildWhatsAppUrl } from '@/lib/utils'

type Props = {
  businessName: string
  link: { slug: string; is_active: boolean; whatsapp: string | null } | null
  available: number
  withoutPhoto: number
}

export function CatalogLinkForm({ businessName, link, available, withoutPhoto }: Props) {
  const router = useRouter()
  const [whatsapp, setWhatsapp] = useState(link?.whatsapp ?? '')
  const [saving, startSaving] = useTransition()
  const isActive = link?.is_active ?? false

  function save(next: boolean, done: string) {
    startSaving(async () => {
      const result = await saveCatalogLinkAction({ isActive: next, whatsapp })
      if (result.error) toast.error(result.error)
      else {
        toast.success(done)
        router.refresh()
      }
    })
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Enlace copiado')
    } catch {
      toast.error('No se pudo copiar. Mantén presionado el enlace para copiarlo.')
    }
  }

  return (
    <div className="grid max-w-4xl grid-cols-1 gap-6 lg:grid-cols-2">
      <QuoteCard title={isActive ? 'Tu catálogo está abierto' : 'Tu catálogo está cerrado'} id="catalog-link">
        {isActive && link ? (
          <>
            <p className="select-all break-all rounded-lg bg-slate-100 p-3 font-medium">{publicCatalogUrl(link.slug)}</p>
            <Button
              className="h-11 w-full"
              nativeButton={false}
              id="share-catalog-whatsapp"
              render={<a href={buildWhatsAppUrl('', shareMessage(businessName, link.slug))} target="_blank" rel="noopener noreferrer" />}
            >
              <MessageCircle /> Compartir por WhatsApp
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-11" onClick={() => copy(publicCatalogUrl(link.slug))} id="copy-catalog-link">
                <Copy /> Copiar enlace
              </Button>
              <Button
                variant="outline"
                className="h-11"
                nativeButton={false}
                id="preview-catalog"
                render={<a href={`/catalogo/${link.slug}`} target="_blank" rel="noopener noreferrer" />}
              >
                <ExternalLink /> Ver como clienta
              </Button>
            </div>
            <Button variant="ghost" className="h-11" disabled={saving} onClick={() => save(false, 'Catálogo cerrado')} id="close-catalog">
              Cerrar el catálogo
            </Button>
          </>
        ) : (
          <>
            <p className="text-[var(--text-secondary)]">
              Al abrirlo, cualquier persona con el enlace puede ver tus productos, fotos y precios, y enviarte una solicitud.
            </p>
            <Button className="h-11 w-full" disabled={saving} onClick={() => save(true, 'Catálogo abierto')} id="open-catalog">
              {saving ? 'Abriendo…' : 'Abrir mi catálogo'}
            </Button>
          </>
        )}
      </QuoteCard>

      <div className="flex flex-col gap-6">
        <QuoteCard title="Tu WhatsApp">
          <p className="text-[var(--text-secondary)]">Tu clienta puede avisarte por ahí después de enviar la solicitud.</p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              save(isActive, 'WhatsApp guardado')
            }}
          >
            <Input
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="300 123 4567"
              aria-label="Tu WhatsApp"
              id="catalog-whatsapp"
              className="h-11 flex-1"
            />
            <Button type="submit" variant="outline" className="h-11 px-4" disabled={saving}>
              Guardar
            </Button>
          </form>
        </QuoteCard>

        <QuoteCard title="Qué se muestra">
          <p>
            <strong>{available === 1 ? '1 producto' : `${available} productos`}</strong> con existencias, activos, con precio y sin vencer.
            {withoutPhoto > 0 && ` A ${withoutPhoto} ${withoutPhoto === 1 ? 'le' : 'les'} falta la foto.`}
          </p>
          <p className="text-[var(--text-secondary)]">
            Nunca se ven tu costo, tu ganancia ni los puntos, y nadie puede pedir más de lo que tienes. Para ocultar un producto, desactívalo en{' '}
            <Link href="/dashboard/products" className="text-primary">
              Productos
            </Link>
            .
          </p>
          <p className="text-[var(--text-secondary)]">
            Las solicitudes llegan a{' '}
            <Link href="/dashboard/quotes" className="text-primary">
              Cotizaciones
            </Link>{' '}
            y no descuentan existencias hasta que las conviertas en venta.
          </p>
        </QuoteCard>
      </div>
    </div>
  )
}
