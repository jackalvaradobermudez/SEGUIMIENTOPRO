'use client'

import { useState } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { clientGroupSchema, type ClientGroupFormData } from '@/lib/validations/group'
import { createGroupAction, updateGroupAction } from '@/app/dashboard/clients/groups/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

type GroupFormProps = {
  groupId?: string
  defaultValues?: Partial<ClientGroupFormData>
}

export function GroupForm({ groupId, defaultValues }: GroupFormProps) {
  const [submitting, setSubmitting] = useState(false)
  const isEditing = !!groupId

  const form = useForm<ClientGroupFormData>({
    // z.coerce fields make the resolver's input type diverge from ClientGroupFormData; cast is safe at runtime.
    resolver: zodResolver(clientGroupSchema) as Resolver<ClientGroupFormData>,
    defaultValues: {
      name: '',
      discount_percent: 0,
      credit_days: 0,
      shipping_cost: 0,
      ...defaultValues,
    },
  })

  async function onSubmit(values: ClientGroupFormData) {
    setSubmitting(true)

    const formData = new FormData()
    Object.entries(values).forEach(([key, value]) => formData.set(key, String(value ?? '')))

    const result = isEditing
      ? await updateGroupAction(groupId!, formData)
      : await createGroupAction(formData)

    if (result && 'error' in result) {
      toast.error(result.error)
      setSubmitting(false)
      return
    }

    toast.success(isEditing ? 'Grupo actualizado' : 'Grupo creado')
    setSubmitting(false)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" id="group-form">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre *</FormLabel>
              <FormControl>
                <Input placeholder="Ej: Mayoristas, Minoristas, VIP" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="discount_percent"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descuento (%)</FormLabel>
              <FormControl>
                <Input type="number" min={0} max={100} step="0.01" placeholder="0" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="credit_days"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Plazo de pago (días)</FormLabel>
              <FormControl>
                <Input type="number" min={0} max={365} step={1} placeholder="0" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="shipping_cost"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Valor de envío</FormLabel>
              <FormControl>
                <Input type="number" min={0} step="0.01" placeholder="0" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" id="group-form-submit" disabled={submitting} size="lg" className="w-full sm:w-auto sm:self-start">
          {submitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear grupo'}
        </Button>
      </form>
    </Form>
  )
}
