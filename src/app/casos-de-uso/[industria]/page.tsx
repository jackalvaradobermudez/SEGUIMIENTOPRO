import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { industryPages, getIndustryPageBySlug } from '@/lib/data/industry-pages'
import { constructMetadata } from '@/lib/seo'
import { LandingNavbar } from '@/components/landing/navbar'
import { LandingFooter } from '@/components/landing/footer'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { ArrowRight, CheckCircle2, ShieldCheck, Users } from 'lucide-react'

// SSG: Generar estáticamente todas las rutas
export async function generateStaticParams() {
  return industryPages.map((page) => ({
    industria: page.slug,
  }))
}

// Metadata Dinámica
export async function generateMetadata({
  params,
}: {
  params: Promise<{ industria: string }>
}): Promise<Metadata> {
  const { industria } = await params
  const pageData = getIndustryPageBySlug(industria)

  if (!pageData) {
    return {}
  }

  return constructMetadata({
    title: pageData.title,
    description: pageData.description,
  })
}

export default async function IndustryPage({ params }: { params: Promise<{ industria: string }> }) {
  const { industria } = await params
  const pageData = getIndustryPageBySlug(industria)

  if (!pageData) {
    notFound()
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `SeguimientoPro para ${pageData.keyword}`,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web, iOS, Android',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'COP' },
    description: pageData.description,
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.8',
      ratingCount: '98'
    }
  }

  return (
    <div className="min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingNavbar />
      <main>
        {/* HERO PROGRAMÁTICO */}
        <section className="relative overflow-hidden bg-slate-950 pt-32 pb-20 lg:pt-48 lg:pb-32 text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center rounded-full bg-blue-500/10 px-3 py-1 text-sm font-medium text-blue-400 ring-1 ring-inset ring-blue-500/20 mb-6">
                Especial para {pageData.keyword}
              </span>
              <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                {pageData.h1}
              </h1>
              <p className="mt-6 text-lg leading-8 text-slate-300">
                {pageData.subtitle}
              </p>
              <div className="mt-10 flex items-center justify-center gap-x-6">
                <Link href="/register" passHref legacyBehavior>
                  <Button size="lg" className="rounded-full h-14 px-8 text-base bg-blue-600 hover:bg-blue-500 shadow-xl shadow-blue-900/20">
                    Comenzar gratis
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* BENEFICIOS */}
        <section className="py-24 bg-slate-50">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Sabemos lo difícil que es {pageData.painPoint}
              </h2>
              <p className="mt-6 text-lg leading-8 text-slate-600">
                Por eso creamos una herramienta que te quita ese dolor de cabeza.
              </p>
            </div>
            
            <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-none">
              <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-16 lg:max-w-none lg:grid-cols-3">
                <div className="flex flex-col rounded-2xl bg-white p-8 ring-1 ring-slate-200 shadow-sm">
                  <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-slate-900">
                    <ShieldCheck className="h-5 w-5 flex-none text-blue-600" aria-hidden="true" />
                    Cuentas Claras
                  </dt>
                  <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-slate-600">
                    <p className="flex-auto">Registra la deuda total y los abonos parciales. Siempre sabrás exactamente el saldo final sin equivocarte.</p>
                  </dd>
                </div>
                <div className="flex flex-col rounded-2xl bg-white p-8 ring-1 ring-slate-200 shadow-sm">
                  <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-slate-900">
                    <Users className="h-5 w-5 flex-none text-blue-600" aria-hidden="true" />
                    Recordatorios Amigables
                  </dt>
                  <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-slate-600">
                    <p className="flex-auto">El sistema escribe el mensaje por ti y tú lo envías con un clic. Ya no tendrás que pensar cómo cobrar sin sonar pesado.</p>
                  </dd>
                </div>
                <div className="flex flex-col rounded-2xl bg-white p-8 ring-1 ring-slate-200 shadow-sm">
                  <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-slate-900">
                    <CheckCircle2 className="h-5 w-5 flex-none text-blue-600" aria-hidden="true" />
                    Accesible y Seguro
                  </dt>
                  <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-slate-600">
                    <p className="flex-auto">Incluso si pierdes tu celular, toda tu información de {pageData.keyword} está segura en la nube.</p>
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
