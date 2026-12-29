'use client'

import { useTransition } from 'react'
import { useFieldArray, useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { savePeriodAction } from '@/app/dashboard/orders/actions'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { quarterEnd } from '@/lib/points'
import { periodSchema, type PeriodFormData } from '@/lib/validations/order'

export function PeriodForm({ periodId, defaultValues }: { periodId: string | null; defaultValues: PeriodFormData }) {
  const [saving, startSaving] = useTransition()
  const form = useForm<PeriodFormData>({
    // z.coerce separa el tipo de entrada del de salida; en ejecución es el mismo formulario.
    resolver: zodResolver(periodSchema) as Resolver<PeriodFormData>,
    defaultValues,
  })
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'levels' })

  function handleRemove(index: number) {
    const goal = Number(form.getValues('goal'))
    remove(index)
    // La meta apunta a una posición: se corre con su nivel. Si se quitó ese nivel, queda el primero.
    if (index < goal) form.setValue('goal', goal - 1)
    else if (index === goal) form.setValue('goal', 0)
  }

  function onSubmit(values: PeriodFormData) {
    startSaving(async () => {
      const result = await savePeriodAction(periodId, values)
      if (result?.error) toast.error(result.error)
    })
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex max-w-xl flex-col gap-6" id="period-form">
        <p className="rounded-xl bg-[var(--warning-soft)] p-4 text-sm">
          Los niveles son valores de referencia, no oficiales. Compara fechas, nombres y puntos con el folleto vigente de tu
          compañía y corrígelos aquí.
        </p>

        <div className="grid grid-cols-2 items-start gap-4">
          <FormField
            control={form.control}
            name="starts_on"
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel>El trimestre empieza *</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    {...field}
                    onChange={(event) => {
                      field.onChange(event)
                      if (event.target.value && !form.getValues('ends_on')) {
                        form.setValue('ends_on', quarterEnd(event.target.value))
                        form.clearErrors('ends_on')
                      }
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="ends_on"
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel>Termina *</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-medium">Niveles</legend>
          <p className="text-sm text-[var(--text-secondary)]">Marca el que quieres alcanzar este trimestre.</p>
          {fields.map((level, index) => (
            <div key={level.id} className="flex items-start gap-3">
              <FormField
                control={form.control}
                name="goal"
                render={({ field }) => (
                  <input
                    type="radio"
                    name="goal"
                    className="mt-2 size-4 shrink-0 accent-[var(--brand-500)]"
                    checked={Number(field.value) === index}
                    onChange={() => field.onChange(index)}
                    aria-label={`Meta: nivel ${index + 1}`}
                  />
                )}
              />
              <FormField
                control={form.control}
                name={`levels.${index}.name`}
                render={({ field }) => (
                  <FormItem className="min-w-0 flex-1">
                    <FormControl>
                      <Input placeholder="Nombre" aria-label={`Nombre del nivel ${index + 1}`} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`levels.${index}.points`}
                render={({ field }) => (
                  <FormItem className="w-28">
                    <FormControl>
                      <Input type="number" min={1} step="0.01" aria-label={`Puntos del nivel ${index + 1}`} {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => handleRemove(index)}
                disabled={fields.length === 1}
                aria-label={`Eliminar nivel ${index + 1}`}
              >
                <X className="size-4" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            id="add-level"
            onClick={() => append({ name: '', points: 0 })}
          >
            <Plus className="size-4" />
            Agregar nivel
          </Button>
        </fieldset>

        <FormField
          control={form.control}
          name="is_confirmed"
          render={({ field }) => (
            <FormItem className="flex-row items-center gap-2">
              <FormControl>
                <Checkbox checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
              <FormLabel className="cursor-pointer">Ya los comparé con el folleto vigente</FormLabel>
            </FormItem>
          )}
        />

        <Button type="submit" disabled={saving} className="h-11 self-start" id="save-period">
          {saving ? 'Guardando...' : 'Guardar meta'}
        </Button>
        <p className="text-xs text-[var(--text-secondary)]">
          SeguimientoPro es independiente. No está afiliada a ninguna compañía de venta directa ni la representa.
        </p>
      </form>
    </Form>
  )
}
