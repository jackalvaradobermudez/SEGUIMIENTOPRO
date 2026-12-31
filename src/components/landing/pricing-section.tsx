import Link from 'next/link'
import { Check, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ANNUAL_LAUNCH_PRICE, ANNUAL_PRICE, cop, MONTHLY_PRICE } from '@/lib/pro-plans'

const PLANS = [
  {
    name: 'Gratis',
    price: '$0 /mes',
    cta: 'Crear cuenta gratis',
    href: '/register',
    popular: false,
    desc: 'Ideal para empezar a ordenar clientes, ventas y cobros sin fricción.',
    features: ['Hasta 20 clientes', 'Hasta 15 productos', 'Hasta 30 ventas al mes', 'Gestión básica de cobros', 'Cartera por edades', 'Recibos PDF', 'WhatsApp con plantillas', 'Calendario de vencimientos'],
  },
  {
    name: 'PRO',
    price: `${cop(MONTHLY_PRICE)} /mes`,
    note: `O ${cop(ANNUAL_LAUNCH_PRICE)} el primer año. Después, ${cop(ANNUAL_PRICE)} al año.`,
    cta: 'Probar PRO 30 días gratis',
    href: '/register',
    popular: true,
    desc: 'Pruébalo 30 días gratis, sin tarjeta. Si no pagas, pasas al plan Gratis y conservas tus datos.',
    features: ['Clientes ilimitados', 'Productos ilimitados', 'Ventas ilimitadas', 'Gestión completa de cobros', 'Cartera por edades', 'Estados de cuenta PDF', 'Reportes exportables', 'Soporte prioritario', 'Calendario completo', 'Mejor control operativo'],
  },
]

export function PricingSection() {
  return (
    <section id="pricing" className="bg-white px-6 py-32 sm:py-40">
      <div className="mx-auto max-w-4xl">
        <h2 className="text-center font-outfit text-[40px] font-bold leading-[1.15] tracking-[-0.02em] text-slate-900 sm:text-[48px]">
          Prueba PRO 30 días gratis. Paga solo si te sirve.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-center text-lg leading-relaxed text-slate-500">
          Toda cuenta nueva empieza con PRO completo. Sin contratos, sin instalación y sin tarjeta de crédito.
        </p>

        <div className="mt-16 grid gap-8 sm:grid-cols-2 sm:items-center">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={
                plan.popular
                  ? 'relative rounded-3xl border border-blue-200 bg-white p-9 shadow-[0_30px_70px_rgba(190,49,113,0.18)] sm:scale-[1.04]'
                  : 'relative rounded-3xl border border-slate-200 bg-white p-8'
              }
            >
              {plan.popular && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[var(--brand-600)] px-4 py-1 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(190,49,113,0.4)]">Recomendado</span>
              )}
              <h3 className="text-2xl font-bold text-slate-900">{plan.name}</h3>
              <p className="mt-2 font-outfit text-[44px] font-extrabold text-slate-900">{plan.price}</p>
              {'note' in plan && <p className="mt-1 text-sm font-semibold text-[var(--brand-600)]">{plan.note}</p>}
              <p className="mt-1 text-sm text-slate-500">{plan.desc}</p>

              <ul className="mt-8 space-y-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-sm text-slate-600">
                    <Check size={15} className="mt-0.5 shrink-0 text-emerald-500" />{f}
                  </li>
                ))}
              </ul>

              <Link href={plan.href} className="mt-8 block">
                <Button
                  className={`h-12 w-full rounded-2xl text-sm font-semibold ${plan.popular ? 'bg-[var(--brand-600)] text-white hover:bg-[var(--brand-500)] shadow-[0_8px_25px_rgba(190,49,113,0.25)]' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
                >
                  {plan.cta}
                  {plan.name === 'Gratis' && <ArrowRight size={16} className="ml-2" />}
                </Button>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
