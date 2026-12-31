'use client'

import { useTransition } from 'react'
import { Copy, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { revokeConsentAction } from '@/app/dashboard/collections/actions'
import { Button } from '@/components/ui/button'
import { CHANNEL_LABEL, consentRequestMessage, consentUrl } from '@/lib/reminders/consent'
import type { Channel } from '@/lib/reminders/plan'
import { buildWhatsAppUrl, formatDate } from '@/lib/utils'

export type ConsentStatus = { purpose: 'payments' | 'products'; channel: Channel; granted: boolean; date: string }

const OPTIONS = [
  { purpose: 'payments', channel: 'whatsapp', label: `Pagos por ${CHANNEL_LABEL.whatsapp}` },
  { purpose: 'payments', channel: 'email', label: 'Pagos por correo electrónico' },
  { purpose: 'products', channel: 'whatsapp', label: `Productos por ${CHANNEL_LABEL.whatsapp}` },
] as const

export function ConsentCard({
  client,
  businessName,
  consents,
}: {
  client: { id: string; name: string; phone: string | null; consent_token: string }
  businessName: string
  consents: ConsentStatus[]
}) {
  const [pending, startTransition] = useTransition()

  const revoke = ({ channel, purpose }: ConsentStatus) =>
    startTransition(async () => {
      const result = await revokeConsentAction(client.id, channel, purpose)
      if (result.error) toast.error(result.error)
      else toast.success('Autorización retirada')
    })

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(consentUrl(client.consent_token))
      toast.success('Enlace copiado')
    } catch {
      toast.error('No se pudo copiar el enlace.')
    }
  }

  return (
    <section
      id="client-consents"
      className="mb-8 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 text-sm"
    >
      <h2 className="text-base font-bold">Autorización para escribirle</h2>
      <p className="mt-1 text-muted-foreground">El cliente decide desde su enlace. Sin su autorización no se le envían recordatorios ni avisos.</p>
      <ul className="my-4 flex flex-col gap-2">
        {OPTIONS.map(({ purpose, channel, label }) => {
          const consent = consents.find((c) => c.channel === channel && c.purpose === purpose)
          return (
            <li key={label} className="flex min-h-9 flex-wrap items-center justify-between gap-2">
              <span>
                <strong>{label}:</strong>{' '}
                {consent ? `${consent.granted ? 'autorizado' : 'no autorizado'} desde el ${formatDate(consent.date)}` : 'sin respuesta'}
              </span>
              {consent?.granted && (
                <Button variant="outline" size="sm" disabled={pending} onClick={() => revoke(consent)}>
                  Retirar
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        {client.phone && (
          <Button
            variant="outline"
            nativeButton={false}
            render={
              <a
                href={buildWhatsAppUrl(client.phone, consentRequestMessage(client.name, businessName, client.consent_token))}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <MessageCircle /> Enviarle el enlace
          </Button>
        )}
        <Button variant="outline" onClick={copyLink}>
          <Copy /> Copiar enlace
        </Button>
      </div>
    </section>
  )
}
