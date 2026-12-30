import { z } from 'zod'

export const productSchema = z.object({
  name: z.string().min(2, 'Mínimo 2 caracteres').max(100),
  description: z.string().max(300).optional().or(z.literal('')),
  category: z.string().max(50).optional().or(z.literal('')),
  sku: z.string().max(30).optional().or(z.literal('')),
  default_price: z.coerce.number().min(0, 'El precio no puede ser negativo'),
  cost_price: z.preprocess(
    (value) => (value === '' || value == null ? undefined : value),
    z.coerce.number().min(0, 'El costo no puede ser negativo').optional(),
  ),
  points: z.preprocess(
    (value) => (value === '' || value == null ? undefined : value),
    z.coerce.number().min(0, 'Los puntos no pueden ser negativos').optional(),
  ),
  // Vacío usa el estimado; 0 es no avisar.
  repurchase_days: z.preprocess(
    (v) => (v === '' || v == null ? undefined : v),
    z.coerce.number().int('Escribe días completos').min(0, 'No puede ser negativo').max(730, 'Máximo 730 días').optional(),
  ),
  unit: z.string().min(1).default('unidad'),
  lot: z.string().max(50).optional().or(z.literal('')),
  expiry_date: z.string().max(10).optional().or(z.literal('')),
  track_stock: z.boolean().default(false),
  stock: z.coerce.number().min(0).default(0),
  stock_minimum: z.coerce.number().min(0).default(0),
})

export type ProductFormData = z.infer<typeof productSchema>
