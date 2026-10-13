export interface SoftwarePageData {
  slug: string
  keyword: string
  title: string
  description: string
  h1: string
  subtitle: string
  useCase: string
}

export const softwarePages: SoftwarePageData[] = [
  {
    slug: 'crm-para-ventas',
    keyword: 'CRM para ventas',
    title: 'El CRM para ventas a crédito más fácil de usar',
    description: 'Gestiona tu cartera, automatiza cobros y no pierdas rastro de ninguna venta. El CRM diseñado para emprendedores.',
    h1: 'El CRM de ventas a crédito que tu negocio necesita',
    subtitle: 'Deja de usar cuadernos y Excel. Controla exactamente quién te debe, cuánto te debe y cuándo cobrar.',
    useCase: 'pequeños negocios y emprendedores',
  },
  {
    slug: 'software-para-cartera',
    keyword: 'Software para cartera',
    title: 'Software para control de cartera vencida',
    description: 'Recupera el control de tu cartera vencida. Registra abonos, envía recordatorios por WhatsApp y mejora tu flujo de caja.',
    h1: 'Software simple para controlar tu cartera',
    subtitle: 'Diseñado para que sepas en segundos el estado de tus cobros y aumentes la recuperación de dinero.',
    useCase: 'comerciantes e independientes',
  },
  {
    slug: 'app-para-cobrar-clientes',
    keyword: 'App para cobrar clientes',
    title: 'La App para cobrar a clientes sin perder la relación',
    description: 'Envía mensajes de cobro efectivos, registra los pagos parciales y organiza todas tus ventas a crédito desde tu celular.',
    h1: 'Cobra a tus clientes de manera profesional',
    subtitle: 'Nuestra app organiza tus cobros por fecha y te ayuda a enviar mensajes amigables pero efectivos.',
    useCase: 'ventas directas y catálogos',
  },
  {
    slug: 'ventas-a-credito',
    keyword: 'Ventas a crédito',
    title: 'Sistema de gestión de ventas a crédito',
    description: 'Da crédito de forma segura. Lleva el historial completo de cada cliente y evita perder dinero por olvidos.',
    h1: 'Gestiona tus ventas a crédito sin estrés',
    subtitle: 'El cuaderno se pierde, el Excel se corrompe. Nuestro sistema guarda cada venta y abono en la nube, para siempre.',
    useCase: 'tiendas, ferreterías y boutiques',
  },
  {
    slug: 'cuaderno-de-fiados-digital',
    keyword: 'Cuaderno de fiados digital',
    title: 'Tu cuaderno de fiados, ahora digital y seguro',
    description: 'Reemplaza la libreta de papel por una app. Lleva la cuenta de lo que te fían tus clientes sin tachones ni errores.',
    h1: 'El fin de la libreta de papel para fío',
    subtitle: 'Lleva tus anotaciones de cuentas por cobrar en una aplicación segura que calcula automáticamente los saldos.',
    useCase: 'tiendas de barrio y minimercados',
  },
  {
    slug: 'control-de-cuentas-por-cobrar',
    keyword: 'Control de cuentas por cobrar',
    title: 'Software de control de cuentas por cobrar',
    description: 'Evita la iliquidez organizando tus cuentas por cobrar. Genera reportes al instante y automatiza la gestión de deudas.',
    h1: 'Organiza tus cuentas por cobrar sin ser contador',
    subtitle: 'Un sistema que te dice exactamente cuánto dinero tienes en la calle y cómo recuperarlo más rápido.',
    useCase: 'pymes y negocios locales',
  },
  {
    slug: 'app-para-fiados',
    keyword: 'App para fiados',
    title: 'La mejor app para anotar fiados y abonos',
    description: 'La app definitiva para llevar el control de fiados. Anota deudas, registra pagos a cuotas y consulta saldos desde tu celular.',
    h1: 'Fía con seguridad usando la app líder en cobranza',
    subtitle: 'No le temas a fiar. Si organizas bien tus anotaciones y avisas a tiempo, tus clientes te pagan seguro.',
    useCase: 'comerciantes y ventas informales',
  },
  {
    slug: 'sistema-de-cobranza-whatsapp',
    keyword: 'Sistema de cobranza por WhatsApp',
    title: 'Integra tus cobros y notificaciones por WhatsApp',
    description: 'Genera textos automáticos amigables para enviar por WhatsApp y agilizar la recuperación de tu dinero sin sonar pesado.',
    h1: 'Cobra a través de WhatsApp en un par de clics',
    subtitle: 'El 90% de los clientes prefieren un recordatorio por chat que una llamada. Te damos la plantilla exacta.',
    useCase: 'todo tipo de negocios',
  },
  {
    slug: 'formato-excel-ventas',
    keyword: 'Formato en Excel para ventas a crédito (Mejor Alternativa)',
    title: 'Deja el Excel y controla tu cartera en la nube',
    description: 'El Excel se daña, se borra y no manda recordatorios. Pásate al software más completo de cuentas por cobrar para pymes.',
    h1: 'La evolución del formato de Excel para tu negocio',
    subtitle: 'Si estás buscando una plantilla en Excel para cobrar, detente. El tiempo que pierdes cuadrando celdas lo recuperas usando nuestra app.',
    useCase: 'emprendedores modernizando su negocio',
  },
  {
    slug: 'crm-financiero-pymes',
    keyword: 'CRM Financiero para Pymes',
    title: 'CRM Financiero enfocado 100% en deudas de clientes',
    description: 'A diferencia de los CRM tradicionales, SeguimientoPro está construido específicamente para controlar lo que te deben.',
    h1: 'El CRM enfocado en que no pierdas tu dinero',
    subtitle: 'No necesitas un CRM complejo de ventas B2B. Necesitas saber si el cliente de ayer te pagó hoy.',
    useCase: 'pymes con volumen alto de facturas',
  }
]

export function getSoftwarePageBySlug(slug: string): SoftwarePageData | undefined {
  return softwarePages.find((page) => page.slug === slug)
}
