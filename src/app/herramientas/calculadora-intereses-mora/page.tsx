import type { Metadata } from 'next'
import { constructMetadata } from '@/lib/seo'
import { LandingNavbar } from '@/components/landing/navbar'
import { LandingFooter } from '@/components/landing/footer'
import { CalculadoraMoraClient } from '@/components/tools/calculadora-mora-client'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

export const metadata: Metadata = constructMetadata({
  title: 'Calculadora de Intereses de Mora para Ventas a Crédito',
  description: 'Herramienta gratuita para calcular exactamente cuánto interés de mora cobrarle a un cliente atrasado según la ley.',
})

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Calculadora de Intereses de Mora SeguimientoPro',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description: 'Simulador online gratuito para calcular intereses de mora en cuentas por cobrar.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'COP',
  },
}

export default function CalculadoraMoraPage() {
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
            <span className="text-slate-900 font-semibold">Calculadora de Mora</span>
          </nav>

          <div className="mb-12">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Calculadora de Intereses de Mora
            </h1>
            <p className="mt-4 text-lg text-slate-600 max-w-3xl">
              No dejes que la inflación o el atraso se coman tu ganancia. Usa este simulador para calcular cuánto interés adicional debes cobrar por ventas vencidas.
            </p>
          </div>

          <CalculadoraMoraClient />
          
          <article className="mt-20 prose prose-slate max-w-3xl">
            <h2>¿Por qué debes cobrar intereses de mora?</h2>
            <p>
              Cuando un cliente se retrasa en un pago, tu negocio está perdiendo liquidez (flujo de caja). Esa falta de liquidez te impide comprar más inventario o pagar tus obligaciones a tiempo. El interés de mora no es un &ldquo;castigo&rdquo;, es una compensación financiera justa por el tiempo adicional que el cliente retuvo tu dinero.
            </p>
            <h3>Cómo funciona esta calculadora</h3>
            <p>
              Esta herramienta utiliza la fórmula de <strong>Interés Simple</strong>, que es la más utilizada en acuerdos comerciales directos (sin capitalización diaria). La fórmula es:
            </p>
            <code>
              Interés = Capital × Tasa Diaria × Días de Atraso
            </code>
            <p>
              <strong>Advertencia:</strong> Revisa siempre que la tasa de interés que ingreses no supere la <em>tasa de usura</em> permitida por la ley mercantil de tu país.
            </p>
          </article>
        </div>
      </main>
      
      <LandingFooter />
    </div>
  )
}
