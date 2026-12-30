import { isWhatsAppConfigured } from '@/lib/whatsapp/cloud-api'
import { runWhatsAppReminders } from '@/lib/whatsapp/run-reminders'

export const maxDuration = 300

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'No autorizado' }, { status: 401 })
  }
  // Las vistas previas no deben escribirles a clientes reales.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') {
    return Response.json({ skipped: 'not_production' })
  }
  if (!isWhatsAppConfigured()) {
    return Response.json({ skipped: 'not_configured' })
  }

  try {
    const totals = await runWhatsAppReminders()
    return Response.json(totals, { status: totals.failed > 0 ? 500 : 200 })
  } catch (error) {
    console.error('[whatsapp]', error instanceof Error ? error.message : error)
    return Response.json({ error: 'No se pudieron procesar los recordatorios' }, { status: 500 })
  }
}
