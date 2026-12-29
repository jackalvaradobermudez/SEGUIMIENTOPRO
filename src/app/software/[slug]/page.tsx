import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { softwarePages, getSoftwarePageBySlug } from '@/lib/data/software-pages'
import { constructMetadata } from '@/lib/seo'
import { LandingNavbar } from '@/components/landing/navbar'
import { LandingFooter } from '@/components/landing/footer'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { ArrowRight, CheckCircle2 } from 'lucide-react'

// SSG: Generar estáticamente todas las rutas
export async function generateStaticParams() {
  return softwarePages.map((page) => ({
    slug: page.slug,
  }))
}

// Metadata Dinámica
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const pageData = getSoftwarePageBySlug(slug)

  if (!pageData) {
    return {}
  }

  return constructMetadata({
    title: pageData.title,
    description: pageData.description,
  })
}

export default async function SoftwarePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const pageData = getSoftwarePageBySlug(slug)

  if (!pageData) {
    notFound()
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'SeguimientoPro',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web, iOS, Android',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'COP' },
    description: pageData.description,
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.9',
      ratingCount: '156'
    }
  }

  return (
    <div className="min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingNavbar />
      <main>
        {/* HERO PROGRAMÁTICO */}
        <section className="relative overflow-hidden bg-slate-50 pt-32 pb-20 lg:pt-48 lg:pb-32">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                {pageData.h1}
              </h1>
              <p className="mt-6 text-lg leading-8 text-slate-600">
                {pageData.subtitle}
              </p>
              <div className="mt-10 flex items-center justify-center gap-x-6">
                <Link href="/register" passHref legacyBehavior>
                  <Button size="lg" className="rounded-full h-14 px-8 text-base bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-600/20">
                    Comenzar gratis
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </Link>
              </div>
              
              <div className="mt-10 flex items-center justify-center gap-4 text-sm font-medium text-slate-600">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-5 w-5 text-blue-600" />
                  <span>Sin tarjeta de crédito</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-5 w-5 text-blue-600" />
                  <span>Para {pageData.useCase}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CÓMO AYUDA AL USUARIO (Contenido Clúster) */}
        <section className="py-24 bg-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                ¿Por qué somos la mejor opción para {pageData.keyword.toLowerCase()}?
              </h2>
              <p className="mt-6 text-lg leading-8 text-slate-600">
                SeguimientoPro está diseñado específicamente para resolver los problemas de cobranza de {pageData.useCase}.
              </p>
            </div>
            
            <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-none">
              <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-16 lg:max-w-none lg:grid-cols-3">
                <div className="flex flex-col">
                  <dt className="text-base font-semibold leading-7 text-slate-900">
                    <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600">
                      <CheckCircle2 className="h-6 w-6 text-white" aria-hidden="true" />
                    </div>
                    Recupera el dinero más rápido
                  </dt>
                  <dd className="mt-1 flex flex-auto flex-col text-base leading-7 text-slate-600">
                    <p className="flex-auto">Con notificaciones automáticas y un dashboard claro, sabrás exactamente a quién cobrarle hoy para mantener tu flujo de caja sano.</p>
                  </dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-base font-semibold leading-7 text-slate-900">
                    <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600">
                      <CheckCircle2 className="h-6 w-6 text-white" aria-hidden="true" />
                    </div>
                    No más hojas de cálculo rotas
                  </dt>
                  <dd className="mt-1 flex flex-auto flex-col text-base leading-7 text-slate-600">
                    <p className="flex-auto">Centraliza toda la información de tus clientes y deudas en la nube. Accede desde tu celular o computador en cualquier momento.</p>
                  </dd>
                </div>
                <div className="flex flex-col">
                  <dt className="text-base font-semibold leading-7 text-slate-900">
                    <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600">
                      <CheckCircle2 className="h-6 w-6 text-white" aria-hidden="true" />
                    </div>
                    Cobra sin dañar la relación
                  </dt>
                  <dd className="mt-1 flex flex-auto flex-col text-base leading-7 text-slate-600">
                    <p className="flex-auto">Envía mensajes de cobro estructurados y profesionales por WhatsApp con un solo clic, aumentando la tasa de respuesta.</p>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  )
}
