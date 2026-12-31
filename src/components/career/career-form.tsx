'use client'

import { useState, useTransition } from 'react'
import { useForm, useWatch, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { saveCareerAction } from '@/app/dashboard/career/actions'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { COUNTRIES, findProgram, PROGRAMS } from '@/lib/career'
import { formatCurrency } from '@/lib/utils'
import { careerSchema, type CareerFormValues } from '@/lib/validations/career'

const OTHER = 'other'
const KNOWN_COMPANIES = [...new Set(PROGRAMS.map((p) => p.company))]
const SELECT_CLASS =
  'h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-base text-[var(--text-primary)] shadow-sm outline-none focus-visible:border-violet-400/60 focus-visible:ring-3 focus-visible:ring-violet-500/20 md:text-sm'

export function CareerForm({ defaultValues, today }: { defaultValues: CareerFormValues; today: string }) {
  const [saving, startSaving] = useTransition()
  const [isOther, setIsOther] = useState(!!defaultValues.company && !KNOWN_COMPANIES.includes(defaultValues.company))
  const form = useForm<CareerFormValues>({
    // El esquema convierte los textos vacíos en null; el servidor vuelve a validar los originales.
    resolver: zodResolver(careerSchema, undefined, { raw: true }) as unknown as Resolver<CareerFormValues>,
    defaultValues,
  })
  const [company, country] = useWatch({ control: form.control, name: ['company', 'country'] })
  const program = findProgram(company, country)
  const hasCompany = isOther || !!company

  /** Los rangos de otra compañía o país no sirven aquí. */
  function resetRank() {
    form.setValue('rank', '')
    form.setValue('since', '')
  }

  function handleCompany(value: string) {
    setIsOther(value === OTHER)
    form.setValue('company', value === OTHER ? '' : value)
    form.clearErrors()
    resetRank()
  }

  /** Un rango distinto es un cambio nuevo: propone hoy para no pisar el anterior. */
  function handleRank(value: string) {
    form.setValue('rank', value)
    form.setValue('since', !value ? '' : value === defaultValues.rank ? defaultValues.since : today)
    form.clearErrors(['rank', 'since'])
  }

  function onSubmit(values: CareerFormValues) {
    if (isOther && !values.company.trim()) {
      form.setError('company', { message: 'Escribe el nombre de la compañía' })
      return
    }
    startSaving(async () => {
      const result = await saveCareerAction(values)
      if (result.error) toast.error(result.error)
      else toast.success('Perfil guardado')
    })
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" id="career-form">
        <div className="flex flex-col gap-2">
          <label htmlFor="company-select" className="text-sm font-medium">
            Compañía
          </label>
          <select
            id="company-select"
            className={SELECT_CLASS}
            value={isOther ? OTHER : company}
            onChange={(event) => handleCompany(event.target.value)}
          >
            <option value="">No vendo para una compañía</option>
            {KNOWN_COMPANIES.map((name) => (
              <option key={name}>{name}</option>
            ))}
            <option value={OTHER}>Otra compañía</option>
          </select>
        </div>

        {isOther && (
          <FormField
            control={form.control}
            name="company"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nombre de la compañía *</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {hasCompany && (
          <>
            <FormField
              control={form.control}
              name="country"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>País</FormLabel>
                  <FormControl>
                    <select
                      {...field}
                      className={SELECT_CLASS}
                      onChange={(event) => {
                        field.onChange(event)
                        resetRank()
                      }}
                    >
                      {COUNTRIES.map(({ code, name }) => (
                        <option key={code} value={code}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  {!program && (
                    <FormDescription>
                      Aún no tenemos las reglas de esta compañía en este país. Puedes escribir tu rango, pero no calculamos tu
                      estatus.
                    </FormDescription>
                  )}
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
              <FormField
                control={form.control}
                name="rank"
                render={({ field }) => (
                  <FormItem className="min-w-0">
                    <FormLabel>Tu rango</FormLabel>
                    <FormControl>
                      {program ? (
                        <select {...field} className={SELECT_CLASS} onChange={(event) => handleRank(event.target.value)}>
                          <option value="">Elige tu rango</option>
                          {program.ranks.map(({ name }) => (
                            <option key={name}>{name}</option>
                          ))}
                        </select>
                      ) : (
                        <Input {...field} onChange={(event) => handleRank(event.target.value)} />
                      )}
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="since"
                render={({ field }) => (
                  <FormItem className="min-w-0">
                    <FormLabel>Desde</FormLabel>
                    <FormControl>
                      <Input type="date" max={today} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="joined_on"
              render={({ field }) => (
                <FormItem className="sm:max-w-60">
                  <FormLabel>Te iniciaste el</FormLabel>
                  <FormControl>
                    <Input type="date" max={today} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="national_area"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Área nacional (opcional)</FormLabel>
                  <FormControl>
                    <Input maxLength={80} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {program && (
              <fieldset className="flex flex-col gap-4 border-t border-[var(--border)] pt-5">
                <legend className="sr-only">Datos para tu estatus</legend>
                <FormField
                  control={form.control}
                  name="active_order_points"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Puntos mínimos en pedidos al mes para estar activa</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={1}
                          step="0.01"
                          className="sm:max-w-60"
                          placeholder={String(program.activeOrderPoints)}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>Déjalo vacío para usar {program.activeOrderPoints}, el mínimo de tu compañía.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="last_active_order_on"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Último mes en que llegaste a ese mínimo con pedidos que no están aquí</FormLabel>
                      <FormControl>
                        <Input type="date" max={today} className="sm:max-w-60" {...field} />
                      </FormControl>
                      <FormDescription>Escribe cualquier día de ese mes. Sirve para calcular tu estatus sin pasar tus pedidos anteriores.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </fieldset>
            )}

            {program && (
              <fieldset className="flex flex-col gap-4 border-t border-[var(--border)] pt-5">
                <legend className="sr-only">Datos para tus metas del mes</legend>
                <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                  {program.discounts.map(({ percent, minAmount }) => (
                    <FormField
                      key={percent}
                      control={form.control}
                      name={`order_minimums.${percent}`}
                      render={({ field }) => (
                        <FormItem className="min-w-0">
                          <FormLabel>Monto para el {percent} %</FormLabel>
                          <FormControl>
                            <Input type="number" min={1} step="1" placeholder={String(minAmount)} {...field} value={field.value ?? ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
                <p className="text-sm text-muted-foreground">
                  Déjalos vacíos para usar los de diciembre de 2026:{' '}
                  {program.discounts.map((d) => `${formatCurrency(d.minAmount, program.currency)} (${d.percent} %)`).join(' y ')}. Cámbialos si tu
                  compañía los actualiza.
                </p>
                <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="circle_months"
                    render={({ field }) => (
                      <FormItem className="min-w-0">
                        <FormLabel>Meses seguidos en {program.circle.name}</FormLabel>
                        <FormControl>
                          <Input type="number" min={1} max={600} step="1" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="circle_until"
                    render={({ field }) => (
                      <FormItem className="min-w-0">
                        <FormLabel>Contados hasta</FormLabel>
                        <FormControl>
                          <Input type="date" max={today} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  Escribe los meses que ya llevabas y cualquier día del último que contó. Desde ahí se suman con tus pedidos.
                </p>
              </fieldset>
            )}
          </>
        )}

        <Button type="submit" disabled={saving} size="lg" className="w-full sm:w-auto sm:self-start" id="save-career">
          {saving ? 'Guardando...' : 'Guardar perfil'}
        </Button>
        <p className="text-xs text-[var(--text-secondary)]">
          SeguimientoPro es independiente. No está afiliada a ninguna compañía de venta directa ni la representa.
        </p>
      </form>
    </Form>
  )
}
