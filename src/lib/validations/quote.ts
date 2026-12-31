import { z } from 'zod'
import { MAX_INSTALLMENTS } from '@/lib/installments'
import { saleItemSchema } from '@/lib/validations/sale'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige una fecha')

export const quoteSchema = z
  .object({
    client_id: z.string().uuid('Selecciona un cliente'),
    valid_until: isoDate,
    discount: z.coerce.number().min(0, 'El descuento no puede ser negativo').default(0),
    shipping_cost: z.coerce.number().min(0, 'El envío no puede ser negativo').default(0),
    notes: z.string().optional().or(z.literal('')),
    items: z.array(saleItemSchema).min(1, 'Agrega al menos un producto'),
  })
  .superRefine((data, ctx) => {
    const subtotal = data.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
    if (subtotal <= 0) {
      ctx.addIssue({ code: 'custom', message: 'Escribe el precio de los productos', path: ['items', 0, 'unit_price'] })
    } else if (data.discount >= subtotal) {
      ctx.addIssue({ code: 'custom', message: 'El descuento debe ser menor que el subtotal', path: ['discount'] })
    }
  })

export type QuoteFormData = z.infer<typeof quoteSchema>

export const convertQuoteSchema = z
  .object({
    /** 0 es de contado; 1 es un solo pago más adelante. */
    installments: z
      .number()
      .int('El número de cuotas debe ser entero')
      .min(0)
      .max(MAX_INSTALLMENTS, `Máximo ${MAX_INSTALLMENTS} cuotas`),
    frequency: z.enum(['weekly', 'biweekly', 'monthly']),
    first_due_date: isoDate.or(z.literal('')),
    payment_method: z.enum(['cash', 'transfer', 'card', 'other']),
    /** Total que se vio en pantalla: si la cotización cambió, no se convierte. */
    total: z.number().positive(),
  })
  .refine((data) => data.installments === 0 || data.first_due_date !== '', {
    message: 'Elige la fecha del primer pago',
    path: ['first_due_date'],
  })

export type ConvertQuoteData = z.infer<typeof convertQuoteSchema>
