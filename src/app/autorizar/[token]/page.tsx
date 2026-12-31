import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { consentText, productConsentText } from '@/lib/reminders/consent'
import { ConsentForm } from './consent-form'
import { getConsentClient } from './get-client'

export const metadata: Metadata = {
  title: 'Elige qué mensajes recibir',
  description: 'Elige qué mensajes quieres recibir y por qué medio.',
  robots: { index: false, follow: false },
  // El enlace identifica al cliente: no debe viajar a otros sitios.
  referrer: 'no-referrer',
}

export default async function ConsentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const client = await getConsentClient(token)
  if (!client) notFound()

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-slate-500">{client.business.name}</p>
        <h1 className="mt-1 font-outfit text-2xl font-bold text-slate-900">
          {client.firstName}, ¿qué mensajes quieres recibir?
        </h1>
        {client.channels.length > 0 ? (
          <ConsentForm
            token={token}
            channels={client.channels}
            products={client.products}
            paymentsText={consentText(client.business.name)}
            productsText={productConsentText(client.business.name)}
          />
        ) : (
          <p className="mt-6 text-sm text-slate-600">{client.business.name} todavía no tiene tu teléfono ni tu correo.</p>
        )}
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          Máximo un mensaje al día, de lunes a viernes de 7 a. m. a 7 p. m. y sábados de 8 a. m. a 3 p. m., sin domingos ni
          festivos (Ley 2300 de 2023). Si no marcas ningún medio, no recibirás mensajes.
        </p>
      </div>
      <p className="mt-4 text-center text-xs text-slate-500">
        Enviado con SeguimientoPro · <a href="/privacidad" className="underline">Privacidad</a>
      </p>
    </main>
  )
}
