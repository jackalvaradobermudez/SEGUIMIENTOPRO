'use client'

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Mail, Bell, CheckCircle2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { saveEmailPreferencesAction } from '@/app/dashboard/settings/actions'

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
  const [pushPermission, setPushPermission] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission
    }
    return 'default'
  })
  const [requesting, setRequesting] = useState(false)

  async function requestPushPermission() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast.error('Este navegador no soporta notificaciones push.')
      return
    }

    setRequesting(true)
    try {
      const permission = await Notification.requestPermission()
      setPushPermission(permission)

      if (permission === 'granted') {
        toast.success('¡Notificaciones del navegador activadas!')
        // Lanzar una notificación push real de demostración de alto nivel
        new Notification('SeguimientoPro', {
          body: 'Notificaciones activadas. Te alertaremos sobre cobros vencidos y cumpleaños.',
          icon: '/favicon.ico',
        })
      } else if (permission === 'denied') {
        toast.error('Has bloqueado las notificaciones. Habilítalas desde la configuración del navegador.')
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
    <div className="sp-card">
      <div className="sp-card-header flex flex-row items-center gap-3 !pb-3">
        <div className="h-8 w-8 rounded-lg bg-violet-500/10 flex items-center justify-center text-violet-400">
          <Bell size={18} />
        </div>
        <div>
          <h3 className="text-base font-bold text-[var(--text-primary)]">Preferencias de Alertas</h3>
          <p className="text-xs text-slate-400">Configura cómo deseas recibir avisos de cobro y resúmenes operativos.</p>
        </div>
      </div>
      <div className="sp-card-content space-y-6">
        {/* Sección: Notificaciones de Navegador */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[var(--text-primary)]">Notificaciones de Escritorio (Push)</span>
              {pushPermission === 'granted' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/20">
                  <CheckCircle2 size={10} /> Activo
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 max-w-md">
              Recibe alertas instantáneas en tu pantalla sobre cobros programados para hoy, promesas de pago rotas y alertas de stock mínimo.
            </p>
          </div>

          <div>
            {pushPermission === 'granted' ? (
              <Button
                variant="outline"
                disabled
                className="border-emerald-500/20 bg-emerald-500/5 text-emerald-400 font-semibold cursor-default"
              >
                Notificaciones Habilitadas
              </Button>
            ) : pushPermission === 'denied' ? (
              <div className="flex items-center gap-2 text-xs text-rose-400 font-medium">
                <AlertCircle size={14} />
                <span>Bloqueado en el navegador</span>
              </div>
            ) : (
              <Button
                onClick={requestPushPermission}
                disabled={requesting}
                className="bg-violet-600 hover:bg-violet-500 text-white font-semibold cursor-pointer shadow-lg hover:shadow-violet-600/20"
              >
                {requesting ? 'Activando...' : 'Activar en este Navegador'}
              </Button>
            )}
          </div>
        </div>

        {/* Sección: Correo electrónico */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Mail size={16} className="text-violet-400" />
            Alertas de Correo Electrónico
          </h3>

          {!emailEnabled && (
            <p id="email-not-enabled" className="flex items-start gap-2 text-xs font-medium text-[var(--warning-500)]">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              El envío de correos aún no está activo. Puedes guardar tus preferencias, pero todavía no se enviará nada.
            </p>
          )}

          <div className="space-y-3.5">
            <label className="flex items-start gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={emailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
                className="mt-1 rounded bg-white border border-slate-300 text-violet-600 focus:ring-violet-500 cursor-pointer"
              />
              <div>
                <p className="text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-600)] transition-colors">Enviar alertas automáticas a clientes</p>
                <p className="text-[10px] text-slate-400">Les escribimos 3 días antes, el día del vencimiento, y 3 y 10 días después, a las 9 a. m. (hora de Colombia), sin domingos ni festivos. Solo a quienes autorizaron el correo desde su enlace, que encuentras en la ficha de cada cliente. Sus respuestas llegan al correo de tu cuenta.</p>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={emailSummary}
                onChange={(e) => setEmailSummary(e.target.checked)}
                className="mt-1 rounded bg-white border border-slate-300 text-violet-600 focus:ring-violet-500 cursor-pointer"
              />
              <div>
                <p className="text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-600)] transition-colors">Recibir resumen semanal de cartera</p>
                <p className="text-[10px] text-slate-400">Te enviaremos un informe los lunes por la mañana con lo que vence en la semana y lo que ya está vencido.</p>
              </div>
            </label>
          </div>

          <Button
            size="sm"
            onClick={handleSaveEmailSettings}
            disabled={savingEmail}
            id="save-email-preferences"
            className="bg-slate-100 border border-slate-200 hover:bg-slate-200 text-[var(--text-primary)] font-semibold cursor-pointer mt-2"
          >
            {savingEmail ? 'Guardando...' : 'Guardar preferencias de correo'}
          </Button>
        </div>
      </div>
    </div>
  )
}
