'use client'

import { useState, useRef } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { whatsappTemplateSchema, type WhatsAppTemplateFormData, TEMPLATE_VARIABLES } from '@/lib/validations/whatsapp-template'
import { interpolateTemplate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/kit'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

const PREVIEW_DATA: Record<string, string> = {
  nombre: 'María López',
  monto: '$150.000',
  monto_pagado: '$50.000',
  saldo_pendiente: '$100.000',
  saldo_total: '$250.000',
  fecha_vencimiento: '15 jul 2026',
  numero_venta: '0042',
  dias_vencido: '12',
  nombre_negocio: 'Mi Negocio',
}

import { updateWhatsAppTemplate } from '@/app/dashboard/settings/template-actions'

interface Props {
  templateId: string
  name: string
  messageBody: string
  onSuccess: () => void
}

export function WhatsAppTemplateForm({ templateId, name, messageBody, onSuccess }: Props) {
  const [submitting, setSubmitting] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const form = useForm<WhatsAppTemplateFormData>({
    resolver: zodResolver(whatsappTemplateSchema) as Resolver<WhatsAppTemplateFormData>,
    defaultValues: { name, message_body: messageBody },
  })

  const messageBodyValue = form.watch('message_body')
  const previewMessage = interpolateTemplate(messageBodyValue ?? '', PREVIEW_DATA)

  function insertVariable(variable: string) {
    const textarea = textareaRef.current
    if (!textarea) return
    const start = textarea.selectionStart ?? 0
    const end = textarea.selectionEnd ?? 0
    const current = form.getValues('message_body')
    const newValue = current.slice(0, start) + `{${variable}}` + current.slice(end)
    form.setValue('message_body', newValue)
    setTimeout(() => {
      textarea.focus()
      textarea.setSelectionRange(start + variable.length + 2, start + variable.length + 2)
    }, 0)
  }

  async function onSubmit(values: WhatsAppTemplateFormData) {
    setSubmitting(true)
    const formData = new FormData()
    formData.set('name', values.name)
    formData.set('message_body', values.message_body)
    const result = await updateWhatsAppTemplate(templateId, formData)
    if (result?.error) {
      toast.error(typeof result.error === 'string' ? result.error : 'Error al guardar.')
    } else {
      toast.success('Plantilla actualizada')
      onSuccess()
    }
    setSubmitting(false)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre</FormLabel>
              <FormControl>
                <Input placeholder="Nombre del mensaje" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="message_body"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Mensaje</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Escribe el mensaje..."
                  rows={4}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={field.disabled}
                  name={field.name}
                  ref={(el) => {
                    field.ref(el)
                    ;(textareaRef as React.MutableRefObject<HTMLTextAreaElement | null>).current = el
                  }}
                />
              </FormControl>
              <div className="flex items-center justify-between">
                <span className="text-sm text-[var(--text-secondary)]">{field.value?.length ?? 0}/500</span>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />

        <div>
          <p className="mb-2 text-sm font-medium">Toca un dato para agregarlo donde está el cursor</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(TEMPLATE_VARIABLES).map(([key, desc]) => (
              <Chip key={key} onClick={() => insertVariable(key)} className="text-sm">
                {desc}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">Así se verá</p>
          <p className="rounded-[14px_14px_4px_14px] bg-[#E4F6DF] px-4 py-3 break-words whitespace-pre-line text-[15px] text-slate-900">
            {previewMessage || 'Escribe un mensaje para verlo aquí.'}
          </p>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? 'Guardando…' : 'Guardar mensaje'}
        </Button>
      </form>
    </Form>
  )
}
