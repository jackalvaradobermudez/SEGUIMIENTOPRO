import { z } from 'zod'

const optionalDate = z
  .string()
  .regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Elige una fecha')
  .transform((value) => value || null)

const emptyToNull = (value: unknown) => (value === '' || value == null ? null : value)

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
      emptyToNull,
      z.coerce.number().positive('Debe ser mayor a 0').nullable(),
    ),
    national_area: z.string().trim().max(80, 'Máximo 80 caracteres'),
    // Por porcentaje de descuento; vacío usa el monto del programa.
    order_minimums: z.record(
      z.string().regex(/^\d{1,2}$/),
      z.preprocess(emptyToNull, z.coerce.number().positive('Debe ser mayor a 0').nullable()),
    ),
    circle_months: z.preprocess(
      emptyToNull,
      z.coerce.number().int('Escribe un número entero').min(1, 'Debe ser 1 o más').max(600, 'Máximo 600').nullable(),
    ),
    circle_until: optionalDate,
  })
  .superRefine((data, ctx) => {
    if (data.rank && !data.since) {
      ctx.addIssue({ code: 'custom', message: 'Elige desde cuándo tienes este rango', path: ['since'] })
    }
    if (data.circle_months && !data.circle_until) {
      ctx.addIssue({ code: 'custom', message: 'Elige el último mes que contó', path: ['circle_until'] })
    }
    if (!data.circle_months && data.circle_until) {
      ctx.addIssue({ code: 'custom', message: 'Escribe cuántos meses llevabas', path: ['circle_months'] })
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
  national_area: string
  order_minimums: Record<string, string>
  circle_months: string
  circle_until: string
}
