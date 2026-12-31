import { z } from 'zod'
import { unitsSchema } from '@/lib/validations/sale'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige una fecha')

export const orderItemSchema = z.object({
  product_id: z.string().uuid('Selecciona un producto'),
  description: z.string(),
  quantity: unitsSchema,
  unit_price: z.coerce.number().min(0, 'No puede ser negativo'),
  // Vacío es "no se conocen", distinto de 0.
  unit_points: z.preprocess(
    (value) => (value === '' || value == null ? null : value),
    z.coerce.number().min(0, 'No pueden ser negativos').nullable(),
  ),
})

export const orderSchema = z
  .object({
    order_date: isoDate,
    discount_percent: z.coerce.number().min(0, 'No puede ser negativo').max(99.99, 'Debe ser menor que 100'),
    notes: z.string().max(500, 'Máximo 500 caracteres').optional().or(z.literal('')),
    items: z.array(orderItemSchema).min(1, 'Agrega al menos un producto'),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>()
    data.items.forEach((item, index) => {
      if (seen.has(item.product_id)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Ya está en el pedido. Suma la cantidad en una sola línea',
          path: ['items', index, 'product_id'],
        })
      }
      seen.add(item.product_id)
    })
  })

export type OrderFormData = z.infer<typeof orderSchema>

const importItemSchema = z
  .object({
    product_id: z.string().uuid().nullable(),
    new_product: z
      .object({
        catalog_product_id: z.string().uuid().nullable(),
        name: z.string().trim().min(1).max(200),
        sku: z.string().max(40).nullable(),
        category: z.string().max(100).nullable(),
        price: z.number().positive('Escribe el precio a clientes de los productos nuevos'),
        points: z.number().min(0).nullable(),
      })
      .nullable(),
    link_sku: z.string().max(40).nullable(),
    track_stock: z.boolean(),
    quantity: unitsSchema,
    unit_price: z.number().min(0),
    unit_points: z.number().min(0),
    from_set: z.boolean(),
  })
  .refine((item) => (item.product_id === null) !== (item.new_product === null), 'Falta elegir un producto')

export const importOrderSchema = z.object({
  company_number: z.string().regex(/^\d{1,20}$/),
  order_date: isoDate,
  discount_percent: z.number().min(0).max(99.99),
  notes: z.string().max(500),
  items: z.array(importItemSchema).min(1, 'No hay productos para cargar').max(300),
})

export const periodSchema = z
  .object({
    starts_on: isoDate,
    ends_on: isoDate,
    levels: z
      .array(
        z.object({
          name: z.string().trim().min(1, 'Escribe el nombre').max(40, 'Máximo 40 caracteres'),
          points: z.coerce.number().positive('Escribe los puntos'),
        }),
      )
      .min(1, 'Agrega al menos un nivel')
      .max(10, 'Máximo 10 niveles'),
    /** Posición del nivel elegido como meta. */
    goal: z.coerce.number().int().min(0),
    is_confirmed: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.ends_on <= data.starts_on) {
      ctx.addIssue({ code: 'custom', message: 'Debe ser después del inicio', path: ['ends_on'] })
    }
    const seen = new Set<number>()
    data.levels.forEach((level, index) => {
      if (seen.has(level.points)) {
        ctx.addIssue({ code: 'custom', message: 'Otro nivel ya tiene estos puntos', path: ['levels', index, 'points'] })
      }
      seen.add(level.points)
    })
    if (!data.levels[data.goal]) {
      ctx.addIssue({ code: 'custom', message: 'Elige tu meta', path: ['goal'] })
    }
  })

export type PeriodFormData = z.infer<typeof periodSchema>

export const adjustmentSchema = z.object({
  adjusted_on: isoDate,
  points: z.coerce.number().refine((value) => value !== 0, 'Escribe los puntos'),
  reason: z.string().trim().min(1, 'Escribe el motivo').max(100, 'Máximo 100 caracteres'),
})
