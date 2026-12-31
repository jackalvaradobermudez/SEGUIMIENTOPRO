import { z } from 'zod'

export const whatsappTemplateSchema = z.object({
  name: z
    .string()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(50, 'El nombre no debe exceder 50 caracteres'),
  message_body: z
    .string()
    .min(10, 'El mensaje debe tener al menos 10 caracteres')
    .max(500, 'El mensaje no debe exceder 500 caracteres (límite de WhatsApp)'),
})

export type WhatsAppTemplateFormData = z.infer<typeof whatsappTemplateSchema>

export const TEMPLATE_VARIABLES = {
  nombre: 'Nombre del cliente',
  monto: 'Lo que debe de la venta',
  monto_pagado: 'Lo que acaba de pagar',
  saldo_pendiente: 'Lo que le falta',
  saldo_total: 'Todo lo que debe',
  fecha_vencimiento: 'Fecha de pago',
  numero_venta: 'Número de la venta',
  dias_vencido: 'Días de atraso',
  nombre_negocio: 'Nombre de tu negocio',
} as const

export type TemplateVariable = keyof typeof TEMPLATE_VARIABLES
