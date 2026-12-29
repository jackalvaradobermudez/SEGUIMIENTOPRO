import { z } from 'zod'

const optionalDate = z
  .string()
  .regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Elige una fecha')
  .transform((value) => value || null)

export const careerSchema = z
  .object({
    company: z.string().trim().max(60, 'Máximo 60 caracteres'),
    country: z.string().regex(/^[A-Z]{2}$/, 'Elige el país'),
    rank: z.string().trim().max(80, 'Máximo 80 caracteres'),
    since: optionalDate,
    joined_on: optionalDate,
    last_active_order_on: optionalDate,
    // Vacío usa el mínimo del programa.
    active_order_points: z.preprocess(
      (value) => (value === '' || value == null ? null : value),
      z.coerce.number().positive('Debe ser mayor a 0').nullable(),
    ),
  })
  .superRefine((data, ctx) => {
    if (data.rank && !data.since) {
      ctx.addIssue({ code: 'custom', message: 'Elige desde cuándo tienes este rango', path: ['since'] })
    }
  })

/** Lo que escribe el formulario, antes de validar. */
export type CareerFormValues = {
  company: string
  country: string
  rank: string
  since: string
  joined_on: string
  last_active_order_on: string
  active_order_points: string
}
