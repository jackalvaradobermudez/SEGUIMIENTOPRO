import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { glossaryTerms, getGlossaryTermBySlug } from '@/lib/data/glossary'
import { constructMetadata } from '@/lib/seo'
import { LandingNavbar } from '@/components/landing/navbar'
import { LandingFooter } from '@/components/landing/footer'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Lightbulb } from 'lucide-react'

export async function generateStaticParams() {
  return glossaryTerms.map((term) => ({
    slug: term.slug,
  }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const termData = getGlossaryTermBySlug(slug)

  if (!termData) {
    return {}
  }

  return constructMetadata({
    title: `¿Qué es ${termData.term}? | Significado y ejemplos`,
    description: termData.shortDefinition,
  })
}

export default async function GlossaryTermPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const termData = getGlossaryTermBySlug(slug)

  if (!termData) {
    notFound()
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'DefinedTerm',
    name: termData.term,
    description: termData.longDefinition,
    inDefinedTermSet: 'https://seguimientopro.com/glosario'
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingNavbar />
      
      <main className="pt-32 pb-24">
        <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <Link 
            href="/glosario" 
            className="inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-500 mb-8"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver al glosario
          </Link>
          
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl mb-6">
            {termData.term}
          </h1>
          
          <div className="prose prose-slate prose-lg max-w-none">
            <p className="lead text-xl text-slate-600 font-medium">
              {termData.shortDefinition}
            </p>
            
            <h2 className="text-2xl font-bold text-slate-900 mt-12 mb-4">Definición Detallada</h2>
            <p className="text-slate-600">
              {termData.longDefinition}
            </p>

            <div className="my-10 rounded-2xl bg-blue-50 p-8 border border-blue-100">
              <h3 className="text-xl font-bold text-slate-900 flex items-center mb-4">
                <Lightbulb className="mr-2 h-6 w-6 text-blue-600" />
                Ejemplo Práctico
              </h3>
              <p className="text-slate-700 italic">
                &ldquo;{termData.example}&rdquo;
              </p>
            </div>

            <h2 className="text-2xl font-bold text-slate-900 mt-12 mb-4">¿Por qué es importante para tu negocio?</h2>
            <p className="text-slate-600">
              {termData.whyItMatters}
            </p>
          </div>

          <hr className="my-12 border-slate-200" />

          {/* Upsell to SeguimientoPro (Rainmaker CRO) */}
          <div className="rounded-3xl bg-slate-900 p-8 sm:p-10 text-center shadow-xl">
            <h3 className="text-2xl font-bold text-white mb-4">
              Controla tu {termData.term.toLowerCase()} sin estrés
            </h3>
            <p className="text-slate-300 mb-8 max-w-xl mx-auto">
              Deja de llevar las cuentas en un cuaderno o en Excel. Nuestro software se encarga de todo para que no pierdas dinero.
            </p>
            <Link href="/register" passHref legacyBehavior>
              <Button size="lg" className="rounded-full h-14 px-8 text-base bg-blue-600 hover:bg-blue-500 w-full sm:w-auto">
                Empieza a usar SeguimientoPro gratis
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </article>
      </main>
      
      <LandingFooter />
    </div>
  )
}
