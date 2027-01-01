'use client'

import { useTransition } from 'react'
import { useForm, useWatch, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Calendar as CalendarIcon, Cake, Phone, RefreshCw, Bell, Loader2 } from 'lucide-react'
import { reminderSchema, type ReminderFormData } from '@/lib/validations/reminder'
import { createReminderAction } from '@/app/dashboard/calendar/actions'
import { ClientCombobox, useNewClients, type ClientOption } from '@/components/forms/client-combobox'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Calendar as CalendarPicker } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { cn, formatCurrency, formatDate } from '@/lib/utils'

const TYPE_OPTIONS = [
  { value: 'collection', label: 'Cobro', icon: Phone },
  { value: 'follow_up', label: 'Seguimiento', icon: RefreshCw },
  { value: 'meeting', label: 'Reunión', icon: Bell },
  { value: 'birthday', label: 'Cumpleaños', icon: Cake },
  { value: 'custom', label: 'Personalizado', icon: Bell },
] as const

const NO_SALE = 'none'

export type ReminderClient = Pick<ClientOption, 'id' | 'name' | 'phone'>
export type ReminderSale = { id: string; sale_number: number; client_id: string; sale_date: string; balance: number | null }

export function ReminderForm({
  clients: savedClients,
  sales,
  currency,
  defaultDate,
  onSuccess,
}: {
  clients: ReminderClient[]
  sales: ReminderSale[]
  currency: string
  defaultDate: string
  onSuccess: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [clients, addClient] = useNewClients(savedClients)

  const form = useForm<ReminderFormData>({
    resolver: zodResolver(reminderSchema) as Resolver<ReminderFormData>,
    defaultValues: {
      reminder_type: 'collection',
      title: '',
      description: '',
      remind_at: defaultDate,
      client_id: '',
      sale_id: '',
    },
  })

  const clientId = useWatch({ control: form.control, name: 'client_id' })
  const clientSales = clientId ? sales.filter((sale) => sale.client_id === clientId) : []
  const saleLabel = (sale: ReminderSale) =>
    `#${sale.sale_number} · ${formatDate(sale.sale_date)} · ${sale.balance ? `debe ${formatCurrency(sale.balance, currency)}` : 'pagada'}`

  function selectClient(id: string) {
    form.setValue('client_id', id)
    form.setValue('sale_id', '')
  }

  function onSubmit(values: ReminderFormData) {
    startTransition(async () => {
      const result = await createReminderAction(values)
      if (result?.error) {
        toast.error(result.error)
        return
      }
      toast.success('Recordatorio creado')
      onSuccess()
    })
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" id="reminder-form">
        <FormField
          control={form.control}
          name="reminder_type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tipo</FormLabel>
              <Select value={field.value} onValueChange={field.onChange} disabled={isPending}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue>{TYPE_OPTIONS.find((option) => option.value === field.value)?.label}</SelectValue>
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {TYPE_OPTIONS.map((opt) => {
                    const Icon = opt.icon
                    return (
                      <SelectItem key={opt.value} value={opt.value}>
                        <span className="flex items-center gap-2">
                          <Icon size={14} />
                          {opt.label}
                        </span>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Título *</FormLabel>
              <FormControl>
                <Input placeholder="Título del recordatorio" {...field} disabled={isPending} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descripción</FormLabel>
              <FormControl>
                <Textarea placeholder="Detalles del recordatorio" rows={2} {...field} disabled={isPending} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="remind_at"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Fecha *</FormLabel>
              <Popover>
                <PopoverTrigger
                  render={
                    <Button variant="outline" className={cn('w-full justify-start font-normal', !field.value && 'text-muted-foreground')} disabled={isPending} />
                  }
                >
                  <CalendarIcon className="mr-2 size-4" />
                  {field.value ? formatDate(field.value) : 'Selecciona una fecha'}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <CalendarPicker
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
          name="client_id"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <FormLabel>Cliente (opcional)</FormLabel>
                {field.value && (
                  <button
                    type="button"
                    id="reminder-clear-client"
                    className="text-sm text-primary hover:underline"
                    onClick={() => selectClient('')}
                  >
                    Quitar
                  </button>
                )}
              </div>
              <ClientCombobox
                clients={clients}
                value={field.value ?? ''}
                onSelect={(client) => selectClient(client.id)}
                onCreate={(client) => {
                  addClient(client)
                  selectClient(client.id)
                }}
              />
              <FormMessage />
            </FormItem>
          )}
        />

        {clientSales.length > 0 && (
          <FormField
            control={form.control}
            name="sale_id"
            render={({ field }) => {
              const selected = clientSales.find((sale) => sale.id === field.value)
              return (
                <FormItem>
                  <FormLabel>Venta (opcional)</FormLabel>
                  <Select
                    value={field.value || NO_SALE}
                    onValueChange={(value) => field.onChange(value === NO_SALE ? '' : value)}
                    disabled={isPending}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue>{selected ? saleLabel(selected) : 'Ninguna'}</SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NO_SALE}>Ninguna</SelectItem>
                      {clientSales.map((sale) => (
                        <SelectItem key={sale.id} value={sale.id}>
                          {saleLabel(sale)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )
            }}
          />
        )}

        <Button type="submit" id="reminder-form-submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 size={14} className="mr-1.5 animate-spin" />
              Guardando...
            </>
          ) : (
            'Guardar recordatorio'
          )}
        </Button>
      </form>
    </Form>
  )
}
