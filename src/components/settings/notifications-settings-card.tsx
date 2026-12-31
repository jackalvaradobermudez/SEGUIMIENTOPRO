'use client'

import { useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { saveEmailPreferencesAction } from '@/app/dashboard/settings/actions'

const noSubscription = () => () => {}
const readPermission = (): NotificationPermission => ('Notification' in window ? Notification.permission : 'default')

export function NotificationsSettingsCard({
  emailPreferences,
  emailEnabled,
}: {
  emailPreferences: { clientAlerts: boolean; weeklySummary: boolean }
  emailEnabled: boolean
}) {
  const [emailAlerts, setEmailAlerts] = useState(emailPreferences.clientAlerts)
  const [emailSummary, setEmailSummary] = useState(emailPreferences.weeklySummary)
  const [savingEmail, setSavingEmail] = useState(false)
  // El permiso solo lo sabe el navegador: el servidor dibuja como si no se hubiera pedido.
  const [answered, setAnswered] = useState<NotificationPermission | null>(null)
  const stored = useSyncExternalStore(noSubscription, readPermission, () => 'default' as const)
  const pushPermission = answered ?? stored
  const [requesting, setRequesting] = useState(false)

  async function requestPushPermission() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast.error('Este navegador no permite avisos.')
      return
    }

    setRequesting(true)
    try {
      const permission = await Notification.requestPermission()
      setAnswered(permission)

      if (permission === 'granted') {
        toast.success('Avisos activados')
        new Notification('SeguimientoPro', {
          body: 'Listo: te avisaremos de cobros vencidos y cumpleaños.',
          icon: '/favicon.ico',
        })
      } else if (permission === 'denied') {
        toast.error('Tu navegador bloqueó los avisos. Permítelos en sus ajustes.')
      }
    } catch (err) {
      console.error(err)
      toast.error('Ocurrió un error al solicitar permisos.')
    } finally {
      setRequesting(false)
    }
  }

  async function handleSaveEmailSettings() {
    setSavingEmail(true)
    const result = await saveEmailPreferencesAction({
      clientAlerts: emailAlerts,
      weeklySummary: emailSummary,
    })
    setSavingEmail(false)

    if ('error' in result) {
      toast.error(result.error)
      return
    }
    toast.success(
      emailEnabled
        ? 'Preferencias de correo guardadas.'
        : 'Preferencias guardadas. Se aplicarán cuando el envío de correos esté activo.',
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Avisos</CardTitle>
        <CardDescription>Para que no se te pase ningún cobro.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="font-semibold">En este equipo</h3>
            <p className="text-sm text-[var(--text-secondary)]">Cobros de hoy, promesas sin cumplir y productos que se acaban.</p>
          </div>
          {pushPermission === 'granted' ? (
            <p className="flex shrink-0 items-center gap-2 text-[15px] font-semibold text-[var(--success)]">
              <CheckCircle2 size={18} aria-hidden /> Activados
            </p>
          ) : pushPermission === 'denied' ? (
            <p className="flex items-start gap-2 text-sm text-[var(--danger)] sm:max-w-56">
              <AlertCircle size={18} className="shrink-0" aria-hidden /> Tu navegador los tiene bloqueados. Permítelos en sus ajustes.
            </p>
          ) : (
            <Button variant="outline" onClick={requestPushPermission} disabled={requesting} className="h-12 w-full sm:w-auto">
              {requesting ? 'Activando…' : 'Activar avisos'}
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-4 border-t border-[var(--border)] pt-6">
          <h3 className="font-semibold">Por correo</h3>
          {!emailEnabled && (
            <p id="email-not-enabled" className="flex items-start gap-2 text-sm text-[var(--warning)]">
              <AlertCircle size={18} className="shrink-0" aria-hidden />
              El envío de correos aún no está activo. Puedes guardar lo que elijas, pero todavía no se enviará nada.
            </p>
          )}
          <EmailOption
            title="Recordarles a mis clientes sus pagos"
            text="Les escribimos 3 días antes, el día del vencimiento, y 3 y 10 días después, a las 9 a. m. (hora de Colombia), sin domingos ni festivos. Solo a quienes autorizaron el correo desde su enlace, que encuentras en la ficha de cada cliente. Sus respuestas llegan al correo de tu cuenta."
            checked={emailAlerts}
            onChange={setEmailAlerts}
          />
          <EmailOption
            title="Recibir mi resumen de la semana"
            text="Los lunes por la mañana: lo que vence en la semana y lo que ya está vencido."
            checked={emailSummary}
            onChange={setEmailSummary}
          />
          <Button
            variant="outline"
            onClick={handleSaveEmailSettings}
            disabled={savingEmail}
            id="save-email-preferences"
            className="h-12 w-full sm:w-auto sm:self-start"
          >
            {savingEmail ? 'Guardando…' : 'Guardar avisos por correo'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function EmailOption({
  title,
  text,
  checked,
  onChange,
}: {
  title: string
  text: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[var(--brand)]"
      />
      <span>
        <span className="block text-[15px] font-medium">{title}</span>
        <span className="block text-sm text-[var(--text-secondary)]">{text}</span>
      </span>
    </label>
  )
}
