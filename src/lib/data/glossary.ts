export interface GlossaryTerm {
  slug: string
  term: string
  shortDefinition: string
  longDefinition: string
  example: string
  whyItMatters: string
}

export const glossaryTerms: GlossaryTerm[] = [
  {
    slug: 'cartera-vencida',
    term: 'Cartera Vencida',
    shortDefinition: 'Deudas de clientes que ya pasaron la fecha de pago acordada.',
    longDefinition: 'La cartera vencida representa el conjunto de créditos, facturas o fiados otorgados a clientes cuyo plazo de pago ya expiró. Es dinero que tu negocio ya debería tener en el banco, pero que sigue en manos de tus clientes. Un alto nivel de cartera vencida afecta directamente la liquidez y capacidad operativa de una empresa.',
    example: 'Si le fiaste mercancía a un cliente para que pagara el 15 del mes, y hoy es 18, ese saldo ya forma parte de tu cartera vencida.',
    whyItMatters: 'Si no controlas la cartera vencida, puedes quedarte sin dinero para pagar a tus proveedores, aunque "en el papel" tu negocio sea rentable.',
  },
  {
    slug: 'flujo-de-caja',
    term: 'Flujo de Caja',
    shortDefinition: 'El dinero real que entra y sale de tu negocio en un periodo determinado.',
    longDefinition: 'El flujo de caja (o cash flow) es la diferencia entre el dinero que ingresa (por ventas al contado o cobros de cartera) y el que sale (pago a proveedores, servicios, nómina). Es el indicador más importante de la salud financiera a corto plazo. Un negocio puede tener muchas ventas a crédito (ingresos futuros), pero si su flujo de caja es negativo hoy, podría quebrar.',
    example: 'Este mes vendiste $5,000, pero solo $2,000 fueron de contado. Si tus gastos son de $3,000, tienes un problema de flujo de caja, aunque las ventas hayan sido altas.',
    whyItMatters: 'El flujo de caja es el oxígeno de tu negocio. Si vendes mucho a crédito y no cobras, te quedarás sin oxígeno.',
  },
  {
    slug: 'ventas-a-credito',
    term: 'Ventas a Crédito',
    shortDefinition: 'Entregar un producto o servicio hoy y cobrarlo en el futuro.',
    longDefinition: 'Las ventas a crédito o "fiadas" son una estrategia comercial donde se otorga financiamiento directo al cliente. Se le permite llevar el producto o disfrutar del servicio inmediatamente, comprometiéndose a pagar el monto total (o en cuotas) en una fecha posterior acordada.',
    example: 'Una tienda de barrio le entrega despensas a un vecino de confianza bajo el acuerdo de que le pagará "el día de quincena".',
    whyItMatters: 'Son una excelente herramienta para fidelizar clientes y aumentar las ventas totales, siempre y cuando se tenga un control estricto de las fechas de cobro.',
  },
  {
    slug: 'cuentas-por-cobrar',
    term: 'Cuentas por Cobrar',
    shortDefinition: 'El dinero total que tus clientes te deben a la fecha de hoy.',
    longDefinition: 'Las cuentas por cobrar son activos líquidos exigibles. Representan el derecho legal que tiene tu negocio de recibir un pago de un cliente por los bienes y servicios que ya le entregaste. Es la suma de tu cartera al día más tu cartera vencida.',
    example: 'Si Juan te debe $100 y María te debe $200, tus cuentas por cobrar totales son $300.',
    whyItMatters: 'Es dinero tuyo que no está en tu bolsillo. Una gestión eficiente convierte estas cuentas en efectivo rápidamente para reinvertir.',
  },
  {
    slug: 'rotacion-de-cartera',
    term: 'Rotación de Cartera',
    shortDefinition: 'El tiempo promedio que tardas en cobrarle a tus clientes.',
    longDefinition: 'Es un indicador financiero que mide qué tan rápido un negocio convierte sus ventas a crédito en efectivo. Una rotación alta significa que cobras rápido. Una rotación baja significa que tus clientes se tardan demasiado en pagarte.',
    example: 'Si tu rotación es de 45 días, significa que desde que vendes a crédito hasta que ves el dinero, pasa en promedio un mes y medio.',
    whyItMatters: 'Si tardas 45 días en cobrar pero debes pagarle a tus proveedores en 30 días, tendrás que endeudarte para cubrir la diferencia de 15 días.',
  },
  {
    slug: 'abono',
    term: 'Abono o Pago Parcial',
    shortDefinition: 'Pago incompleto sobre una deuda total acordada.',
    longDefinition: 'Un abono es una cantidad de dinero entregada por el deudor como anticipo o pago parcial de una cuenta pendiente. En ventas a crédito largas, permitir abonos ayuda a mantener el flujo de caja activo y reduce el riesgo de pérdida total.',
    example: 'Un cliente debe $1,000 por una reparación, y hoy te entrega $300 como abono. Su nuevo saldo es $700.',
    whyItMatters: 'Llevar mal la cuenta de los abonos es la principal causa de discusiones con los clientes ("Yo ya te pagué eso"). Registrarlos evita pérdidas y malentendidos.',
  }
]

export function getGlossaryTermBySlug(slug: string): GlossaryTerm | undefined {
  return glossaryTerms.find((term) => term.slug === slug)
}
