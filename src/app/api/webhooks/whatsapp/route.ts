import { verifySignature } from '@/lib/whatsapp/cloud-api'
import { handleWhatsAppEvent } from '@/lib/whatsapp/handle-event'

/** Meta comprueba la dirección una vez, al conectarla. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const token = process.env.WHATSAPP_VERIFY_TOKEN
  if (!token || params.get('hub.mode') !== 'subscribe' || params.get('hub.verify_token') !== token) {
    return new Response('No autorizado', { status: 403 })
  }
  return new Response(params.get('hub.challenge') ?? '', { headers: { 'Content-Type': 'text/plain' } })
}

export async function POST(request: Request) {
  const body = await request.text()
  if (!verifySignature(body, request.headers.get('x-hub-signature-256'))) {
    return Response.json({ error: 'Firma inválida' }, { status: 401 })
  }
  try {
    await handleWhatsAppEvent(JSON.parse(body))
    return Response.json({ received: true })
  } catch (error) {
    // Meta reintenta cualquier respuesta distinta de 200.
    console.error('[whatsapp]', error instanceof Error ? error.message : error)
    return Response.json({ error: 'No se pudo procesar el evento' }, { status: 500 })
  }
}
