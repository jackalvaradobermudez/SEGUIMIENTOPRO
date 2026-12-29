import type { EmailContent } from './messages'

/** El envío solo funciona con estas dos variables y CRON_SECRET (ver .env.example). */
export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.CRON_SECRET)
}

export async function sendEmail(params: {
  to: string
  fromName: string
  replyTo?: string
  idempotencyKey: string
  content: EmailContent
}): Promise<void> {
  const fromName = params.fromName.replace(/["<>\\\r\n]/g, '').trim() || 'SeguimientoPro'
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': params.idempotencyKey.slice(0, 256),
    },
    body: JSON.stringify({
      from: `"${fromName}" <${process.env.EMAIL_FROM}>`,
      to: [params.to],
      reply_to: params.replyTo,
      ...params.content,
    }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) {
    throw new Error(`Resend respondió ${response.status}`)
  }
}
