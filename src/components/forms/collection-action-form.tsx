'use client'

import { useState } from 'react'
import { useForm, useWatch, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { CalendarIcon, Phone, MessageCircle, MessageSquare, MapPin, Mail, MoreHorizontal } from 'lucide-react'
import { collectionActionSchema, type CollectionActionFormData } from '@/lib/validations/collection-action'
import { createCollectionActionAction } from '@/app/dashboard/sales/[id]/collection-actions'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/kit'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { COLLECTION_RESULTS } from '@/lib/constants'
import { cn, formatDate } from '@/lib/utils'

const TYPE_ICON_MAP: Record<string, typeof Phone> = {
  call: Phone,
  whatsapp: MessageCircle,
  sms: MessageSquare,
  visit: MapPin,
  email: Mail,
  other: MoreHorizontal,
}

const ACTION_TYPES = [
  { value: 'call', label: 'Llamada' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'sms', label: 'SMS' },
  { value: 'visit', label: 'Visita' },
  { value: 'email', label: 'Correo' },
  { value: 'other', label: 'Otro' },
] as const

const RESULT_ITEMS = Object.entries(COLLECTION_RESULTS).map(([value, { label }]) => ({ value, label }))

export function CollectionActionForm({
  saleId,
  clientId,
  today,
  onSuccess,
}: {
  saleId: string
  clientId: string
  /** Hoy en la zona horaria del negocio. */
  today: string
  onSuccess: () => void
}) {
  const [submitting, setSubmitting] = useState(false)

  const form = useForm<CollectionActionFormData>({
    // z.coerce fields cause type divergence; cast is safe at runtime
    resolver: zodResolver(collectionActionSchema) as Resolver<CollectionActionFormData>,
    defaultValues: {
      action_type: 'call',
      action_date: today,
      result: '' as CollectionActionFormData['result'],
      promised_date: '',
      promised_amount: 0,
      notes: '',
    },
  })

  const result = useWatch({ control: form.control, name: 'result' })

  const needsPromise = result === 'promised' || result === 'partial_payment'

  async function onSubmit(values: CollectionActionFormData) {
    setSubmitting(true)
    const res = await createCollectionActionAction(saleId, clientId, values)
    if (res?.error) {
      toast.error(res.error)
      setSubmitting(false)
      return
    }
    toast.success('Cobro anotado')
    setSubmitting(false)
    onSuccess()
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" id="collection-action-form">
        <FormField
          control={form.control}
          name="action_type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>¿Cómo le cobraste?</FormLabel>
              <div className="flex flex-wrap gap-2">
                {ACTION_TYPES.map((type) => {
                  const Icon = TYPE_ICON_MAP[type.value]
                  return (
                    <Chip
                      key={type.value}
                      pressed={field.value === type.value}
                      onClick={() => field.onChange(type.value)}
                      id={`collection-type-${type.value}`}
                    >
                      <Icon className="size-4" aria-hidden />
                      {type.label}
                    </Chip>
                  )
                })}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="action_date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>¿Cuándo?</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="result"
          render={({ field }) => (
            <FormItem>
              <FormLabel>¿Qué te dijo?</FormLabel>
              <div role="group" aria-label="Qué te dijo" className="flex flex-wrap gap-2">
                {RESULT_ITEMS.map((item) => (
                  <Chip
                    key={item.value}
                    pressed={field.value === item.value}
                    onClick={() => field.onChange(field.value === item.value ? '' : item.value)}
                  >
                    {item.label}
                  </Chip>
                ))}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        {needsPromise && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="promised_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>¿Para cuándo?</FormLabel>
                  <Popover>
                    <PopoverTrigger
                      render={<Button variant="outline" className={cn('w-full justify-start font-normal', !field.value && 'text-muted-foreground')} />}
                    >
                      <CalendarIcon className="mr-2 size-4" />
                      {field.value ? formatDate(field.value) : 'Selecciona una fecha'}
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={field.value ? new Date(`${field.value}T00:00:00`) : undefined}
                        onSelect={(date) => field.onChange(date ? date.toISOString().split('T')[0] : '')}
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="promised_amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>¿Cuánto?</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} step="0.01" placeholder="0" {...field} value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notas</FormLabel>
              <FormControl>
                <Textarea placeholder="Algo que quieras recordar" rows={3} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" id="collection-action-form-submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? 'Guardando...' : 'Guardar cobro'}
        </Button>
      </form>
    </Form>
  )
}
