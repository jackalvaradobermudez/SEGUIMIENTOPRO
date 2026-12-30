import { z } from 'zod'

export const previousBalanceSchema = z.object({
  amount: z.coerce
    .number('Escribe el saldo anterior')
    .min(0, 'El saldo no puede ser negativo')
    .max(9_999_999_999_999, 'El saldo es demasiado alto'),
  note: z.string().max(300, 'La nota puede tener hasta 300 caracteres').default(''),
})
