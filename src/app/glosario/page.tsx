import type { Metadata } from 'next'
import { glossaryTerms } from '@/lib/data/glossary'
import { constructMetadata } from '@/lib/seo'
import { LandingNavbar } from '@/components/landing/navbar'
import { LandingFooter } from '@/components/landing/footer'
import Link from 'next/link'
import { ChevronRight, BookOpen } from 'lucide-react'

export const metadata: Metadata = constructMetadata({
  title: 'Glosario Financiero para Emprendedores',
  description: 'Aprende los términos clave sobre finanzas, cartera, cobranza y flujo de caja para llevar tu negocio al siguiente nivel.',
})

export default function GlossaryIndex() {
  return (
    <div className="min-h-screen bg-slate-50">
      <LandingNavbar />
      <main className="pt-24 pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16 mt-10">
            <div className="flex justify-center mb-6">
              <div className="h-16 w-16 bg-blue-100 rounded-2xl flex items-center justify-center">
                <BookOpen className="h-8 w-8 text-blue-600" />
              </div>
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Glosario Financiero
            </h1>
            <p className="mt-4 text-lg text-slate-600">
              Términos que todo emprendedor debe conocer para no perder dinero. Explicados de manera sencilla y directa.
            </p>
          </div>

          <div className="max-w-4xl mx-auto">
            <div className="grid gap-6 md:grid-cols-2">
              {glossaryTerms.map((term) => (
                <Link
                  key={term.slug}
                  href={`/glosario/${term.slug}`}
                  className="group relative flex flex-col items-start justify-between rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 transition-all hover:shadow-md hover:ring-blue-200"
                >
                  <div className="flex items-center justify-between w-full">
                    <h2 className="text-xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {term.term}
                    </h2>
                    <ChevronRight className="h-5 w-5 text-slate-400 group-hover:text-blue-600 transition-colors" />
                  </div>
                  <p className="mt-3 text-slate-600 text-sm leading-6 line-clamp-2">
                    {term.shortDefinition}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  )
}
