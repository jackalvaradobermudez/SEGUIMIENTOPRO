import { z } from 'zod'
import { siteConfig } from '@/lib/seo'
import { formatCurrency } from '@/lib/utils'
import { normalizeText } from '@/lib/product-search'

/** El catálogo que una consultora comparte: su enlace, sus mensajes y la solicitud de la clienta. */

export type PublicProduct = {
  id: string
  name: string
  sku: string | null
  category: string | null
  price: number
  photo: string | null
  /** Lo que puede pedir de una vez: las existencias, con un tope de 20. */
  maxQuantity: number
}

export const publicCatalogUrl = (slug: string) => `${siteConfig.url}/catalogo/${slug}`

/** «Silvia Alarcón NSD» → `silvia-alarcon-nsd-k3x9q`. El final evita choques y que se adivinen enlaces. */
export function createSlug(businessName: string, random = crypto.randomUUID()) {
  const name = normalizeText(businessName).replace(/ /g, '-').slice(0, 40).replace(/-$/, '')
  return `${name || 'catalogo'}-${random.replace(/-/g, '').slice(0, 6)}`
}

export const shareMessage = (businessName: string, slug: string) =>
  `Hola. Este es el catálogo de ${businessName} con lo que hay disponible hoy. Elige lo que te guste y envíame la solicitud desde ahí mismo:\n${publicCatalogUrl(slug)}`

export const requestSchema = z.object({
  requestId: z.uuid(),
  name: z.string().trim().min(2, 'Escribe tu nombre').max(80, 'El nombre es muy largo'),
  phone: z
    .string()
    .max(30, 'Revisa tu número de WhatsApp')
    .refine((v) => /^\d{7,15}$/.test(v.replace(/\D/g, '')), 'Revisa tu número de WhatsApp'),
  note: z.string().trim().max(300, 'La nota puede tener hasta 300 letras'),
  items: z
    .array(z.object({ id: z.uuid(), quantity: z.number().int().min(1).max(20) }))
    .min(1, 'Elige al menos un producto')
    .max(50, 'Puedes pedir hasta 50 productos distintos a la vez'),
  total: z.number().positive(),
  // Las personas no ven este campo; los programas que llenan formularios sí.
  website: z.string().max(0),
})
export type CatalogRequest = z.input<typeof requestSchema>

export type RequestLine = { name: string; quantity: number; price: number }

/** Lo que la clienta le escribe a la consultora después de enviar la solicitud. */
export function requestMessage(params: { clientName: string; number: string; lines: RequestLine[]; currency: string }) {
  const { clientName, number, lines, currency } = params
  const total = lines.reduce((sum, l) => sum + l.quantity * l.price, 0)
  return [
    `Hola, soy ${clientName.trim()}. Te envié la solicitud ${number} desde tu catálogo:`,
    lines.map((l) => `• ${l.quantity} × ${l.name}`).join('\n'),
    `Total: ${formatCurrency(total, currency)}`,
  ].join('\n\n')
}
