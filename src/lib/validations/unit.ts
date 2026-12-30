import { z } from 'zod'

const optionalDay = z
  .string()
  .regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Elige una fecha')
  .transform((value) => value || null)

export const memberSchema = z.object({
  name: z.string().trim().min(1, 'Escribe el nombre').max(80, 'Máximo 80 caracteres'),
  joined_on: optionalDay,
  // Llega como mes (YYYY-MM) y se guarda como su primer día.
  last_active_month: z
    .string()
    .regex(/^(\d{4}-(0[1-9]|1[0-2]))?$/, 'Elige un mes')
    .transform((value) => (value ? `${value}-01` : null)),
})

/** Un nombre por línea, sin líneas vacías ni repetidas. */
export const memberNamesSchema = z
  .string()
  .transform((text) => {
    const names = text.split('\n').map((line) => line.trim().replace(/\s+/g, ' ')).filter(Boolean)
    // Se conserva la primera forma en que se escribió cada nombre.
    return [...new Map(names.reverse().map((name) => [name.toLocaleLowerCase('es'), name])).values()].reverse()
  })
  .pipe(
    z
      .array(z.string().max(80, 'Cada nombre puede tener hasta 80 caracteres'))
      .min(1, 'Escribe al menos un nombre')
      .max(200, 'Agrega hasta 200 a la vez'),
  )

export const monthPointsSchema = z.object({
  month: z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/),
  entries: z
    .array(
      z.object({
        member_id: z.uuid(),
        // null borra lo que había escrito.
        points: z.number('Escribe un número').min(0, 'Los puntos no pueden ser negativos').max(1_000_000, 'Revisa los puntos').nullable(),
      }),
    )
    .min(1)
    .max(500),
})
