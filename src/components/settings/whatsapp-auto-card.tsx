'use client'

import { useTransition } from 'react'
import { AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { setWhatsAppAutoAction } from '@/app/dashboard/settings/actions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'

export function WhatsAppAutoCard({ enabled, pausedReason }: { enabled: boolean; pausedReason: string | null }) {
  const [pending, startTransition] = useTransition()
  const change = (next: boolean) =>
    startTransition(async () => {
      const result = await setWhatsAppAutoAction(next)
      if (result.error) toast.error(result.error)
      else toast.success(next ? 'Recordatorios automáticos activados.' : 'Recordatorios automáticos apagados.')
    })

  return (
    <Card id="whatsapp-auto">
      <CardHeader>
        <CardTitle className="text-base">WhatsApp automático</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <div className="flex items-center justify-between gap-4">
          <span id="whatsapp-auto-label" className="font-medium">Enviar los recordatorios de pago sin que yo los toque</span>
          <Switch aria-labelledby="whatsapp-auto-label" checked={enabled && !pausedReason} onCheckedChange={change} disabled={pending} />
        </div>
        {pausedReason && (
          <p role="alert" className="flex items-start gap-2 text-[var(--danger-500)]">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            Los envíos se detuvieron: {pausedReason} Corrígelo en Meta antes de activarlos otra vez.
          </p>
        )}
        <p className="text-[var(--text-secondary)]">
          Salen a las 8 a. m. (hora de Colombia), 3 días antes, el día del vencimiento, y 3 y 10 días después, sin
          domingos ni festivos. Solo a clientes que autorizaron WhatsApp desde su enlace. Mientras tanto puedes seguir
          enviando a mano desde Cobros.
        </p>
      </CardContent>
    </Card>
  )
}
