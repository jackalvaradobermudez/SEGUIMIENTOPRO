import { z } from 'zod'

export const clientGroupSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(100),
  discount_percent: z.coerce.number().min(0, 'No puede ser negativo').max(100, 'Máximo 100%').default(0),
  credit_days: z.coerce.number().int('Debe ser un número entero').min(0, 'No puede ser negativo').max(365, 'Máximo 365 días').default(0),
  shipping_cost: z.coerce.number().min(0, 'No puede ser negativo').default(0),
})

export type ClientGroupFormData = z.infer<typeof clientGroupSchema>
