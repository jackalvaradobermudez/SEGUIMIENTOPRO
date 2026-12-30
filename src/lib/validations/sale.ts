import { z } from 'zod'
import { MAX_INSTALLMENTS } from '@/lib/installments'

export const saleItemSchema = z.object({
  product_id: z.string().uuid().optional(),
  description: z.string().min(1, 'Descripción requerida'),
  quantity: z.coerce.number().min(0.01, 'Cantidad debe ser mayor a 0'),
  unit_price: z.coerce.number().min(0, 'Precio no puede ser negativo'),
})

export const saleSchema = z
  .object({
    client_id: z.string().uuid('Selecciona un cliente'),
    sale_type: z.enum(['cash', 'credit']),
    sale_date: z.string(),
    due_date: z.string().optional().or(z.literal('')),
    installments: z.coerce
      .number()
      .int('El número de cuotas debe ser entero')
      .min(1, 'Mínimo 1 cuota')
      .max(MAX_INSTALLMENTS, `Máximo ${MAX_INSTALLMENTS} cuotas`)
      .default(1),
    installment_frequency: z.enum(['weekly', 'biweekly', 'monthly']).default('monthly'),
    discount: z.coerce.number().min(0).default(0),
    shipping_cost: z.coerce.number().min(0, 'El envío no puede ser negativo').default(0),
    payment_method: z.enum(['cash', 'transfer', 'card', 'other']),
    notes: z.string().optional().or(z.literal('')),
    /** Saldo anterior del cliente que se suma a esta venta. */
    previous_balance: z.coerce.number().min(0).default(0),
    items: z.array(saleItemSchema),
  })
  .superRefine((data, ctx) => {
    if (data.items.length === 0 && data.previous_balance === 0) {
      ctx.addIssue({ code: 'custom', message: 'Agrega al menos un producto', path: ['items'] })
    }
    // Un descuento mayor que el pedido rebajaría la deuda anterior sin decirlo.
    const orderAmount = data.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) + data.shipping_cost
    if (data.previous_balance > 0 && data.discount > orderAmount) {
      ctx.addIssue({ code: 'custom', message: 'El descuento no puede ser mayor que el pedido', path: ['discount'] })
    }
    if (data.sale_type === 'credit' && !data.due_date) {
      ctx.addIssue({
        code: 'custom',
        message: 'La fecha de vencimiento es requerida para ventas a crédito',
        path: ['due_date'],
      })
    }
  })

export type SaleItemFormData = z.infer<typeof saleItemSchema>
export type SaleFormData = z.infer<typeof saleSchema>
