import type { Metadata } from 'next'
import { constructMetadata } from '@/lib/seo'
import { LandingNavbar } from '@/components/landing/navbar'
import { LandingFooter } from '@/components/landing/footer'
import { GeneradorMensajesClient } from '@/components/tools/generador-mensajes-client'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

export const metadata: Metadata = constructMetadata({
  title: 'Generador de Mensajes de Cobro para WhatsApp',
  description: 'Crea mensajes de cobranza efectivos, profesionales y amigables para enviar por WhatsApp. Plantillas gratuitas listas para copiar.',
})

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Generador de Mensajes de Cobranza WhatsApp',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description: 'Generador online gratuito de mensajes de cobro para WhatsApp con múltiples tonos (amigable, firme, urgente).',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'COP',
  },
}

export default function GeneradorMensajesPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingNavbar />
      
      <main className="pt-24 pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Breadcrumbs */}
          <nav className="flex mb-8 text-sm font-medium text-slate-500">
            <Link href="/" className="hover:text-blue-600 transition-colors">Inicio</Link>
            <ChevronRight className="mx-2 h-4 w-4 shrink-0 text-slate-400" />
            <span className="text-slate-900">Herramientas</span>
            <ChevronRight className="mx-2 h-4 w-4 shrink-0 text-slate-400" />
            <span className="text-slate-900 font-semibold">Generador de Mensajes</span>
          </nav>

          <div className="mb-12">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Generador de Mensajes de Cobro para WhatsApp
            </h1>
            <p className="mt-4 text-lg text-slate-600 max-w-3xl">
              Cobrar no tiene que ser incómodo. Usa nuestra herramienta gratuita para redactar el mensaje perfecto de cobranza y envíalo directamente a tu cliente por WhatsApp.
            </p>
          </div>

          <GeneradorMensajesClient />
          
          <article className="mt-20 prose prose-slate max-w-3xl">
            <h2>Cómo cobrar por WhatsApp sin perder al cliente</h2>
            <p>
              WhatsApp es la herramienta de comunicación más utilizada en Latinoamérica, y cobrar por allí tiene una altísima tasa de respuesta en comparación con el correo electrónico o incluso llamadas telefónicas. Sin embargo, el tono lo es todo.
            </p>
            <h3>El Secreto de un Buen Mensaje de Cobro</h3>
            <ol>
              <li><strong>Sé claro y directo:</strong> Indica exactamente el monto y el concepto de la deuda.</li>
              <li><strong>Evita la confrontación inicial:</strong> Un mensaje amigable asumiendo que &ldquo;se les olvidó&rdquo; funciona el 80% de las veces.</li>
              <li><strong>Dales una salida fácil:</strong> Pídeles que confirmen &ldquo;qué día de esta semana&rdquo; pueden realizar el pago. Eso genera un compromiso de su parte.</li>
            </ol>
            <p>
              Si llegas a los 15 días de atraso, es hora de usar el tono <em>Firme</em>. Si pasas los 30 días, el aviso <em>Urgente</em> ayuda a mostrar las consecuencias de no cumplir con el compromiso adquirido.
            </p>
          </article>
        </div>
      </main>
      
      <LandingFooter />
    </div>
  )
}
