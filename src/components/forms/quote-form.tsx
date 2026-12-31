'use client'

import { useState, useTransition } from 'react'
import { unstable_rethrow } from 'next/navigation'
import { useFieldArray, useForm, useWatch, type Control, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { saveQuoteAction } from '@/app/dashboard/quotes/actions'
import { ClientCombobox, useNewClients, type ClientOption } from '@/components/forms/client-combobox'
import { DraftBoundary, DraftSaver, RemovedNotice, type DraftSession } from '@/components/forms/form-draft'
import { SaleItemRow, type ProductOption } from '@/components/forms/sale-item-row'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { reviveItems, type Draft } from '@/lib/form-draft'
import { takeCart } from '@/lib/use-catalog-cart'
import { formatCurrency } from '@/lib/utils'
import { quoteSchema, type QuoteFormData } from '@/lib/validations/quote'
import type { SaleFormData } from '@/lib/validations/sale'

const BLANK_ITEM: QuoteFormData['items'][number] = { description: '', quantity: 1, unit_price: 0 }

type QuoteFormProps = {
  /** Vacío es una cotización nueva: esas se conservan aunque se salga sin guardar. */
  quoteId: string | null
  businessId: string
  /** Selección del catálogo que llegó en la dirección: al guardar se vacía. */
  cart?: string
  clients: ClientOption[]
  products: ProductOption[]
  today: string
  currency: string
  defaultValues: QuoteFormData
}

function startingQuote({ products, clients, today, cart, defaultValues }: QuoteFormProps, draft: Draft<QuoteFormData> | null) {
  if (!draft) return { values: defaultValues, groupPercent: 0, removed: 0 }
  const saved = draft.values
  const { items, removed } = reviveItems(
    saved.items,
    new Set(products.map((p) => p.id)),
    cart && draft.cart !== cart ? defaultValues.items : [],
    BLANK_ITEM,
  )
  const client = clients.find((c) => c.id === saved.client_id)
  const values = { ...defaultValues, ...saved, items, client_id: client?.id ?? '' }
  if (saved.valid_until < today) values.valid_until = defaultValues.valid_until
  return { values, groupPercent: draft.autoDiscount ? (client?.discount_percent ?? 0) : 0, removed }
}

export function QuoteForm(props: QuoteFormProps) {
  return (
    <DraftBoundary<QuoteFormData>
      storageKey={props.quoteId ? null : `cotizacion-en-curso:${props.businessId}`}
      label="la cotización"
    >
      {(session) => <QuoteFormFields {...props} session={session} />}
    </DraftBoundary>
  )
}

function QuoteFormFields({ session, ...props }: QuoteFormProps & { session: DraftSession<QuoteFormData> }) {
  const { quoteId, businessId, products, today, currency } = props
  const [clients, addClient] = useNewClients(props.clients)
  const cart = props.cart ?? session.draft?.cart
  const [initial] = useState(() => startingQuote(props, session.draft))
  const [saving, startSaving] = useTransition()
  // Descuento del grupo del cliente: sigue al subtotal hasta que se escribe otro a mano.
  const [groupPercent, setGroupPercent] = useState(initial.groupPercent)

  const form = useForm<QuoteFormData>({
    // z.coerce separa el tipo de entrada del de salida; en ejecución es el mismo formulario.
    resolver: zodResolver(quoteSchema) as Resolver<QuoteFormData>,
    defaultValues: initial.values,
  })
  const { isSubmitted } = form.formState
  const { fields, append, remove, update } = useFieldArray({ control: form.control, name: 'items' })
  const items = useWatch({ control: form.control, name: 'items' })
  const discount = Number(useWatch({ control: form.control, name: 'discount' })) || 0
  const shipping = Number(useWatch({ control: form.control, name: 'shipping_cost' })) || 0

  const subtotal = items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unit_price) || 0), 0)
  const groupDiscount = Math.round(subtotal * groupPercent) / 100
  const effectiveDiscount = groupPercent > 0 ? groupDiscount : discount
  const total = Math.max(subtotal - effectiveDiscount + shipping, 0)

  function handleSelectClient(client: ClientOption) {
    form.setValue('client_id', client.id, { shouldValidate: true })
    setGroupPercent(client.discount_percent)
    form.setValue('discount', 0)
    form.setValue('shipping_cost', client.shipping_cost)
  }

  function handleSelectProduct(index: number, product: ProductOption) {
    update(index, {
      ...form.getValues(`items.${index}`),
      product_id: product.id,
      description: product.name,
      unit_price: product.default_price,
    })
    // `update` no revalida: sin esto, los avisos del intento anterior se quedan en pantalla.
    if (isSubmitted) void form.trigger('items')
  }

  function onSubmit(values: QuoteFormData) {
    startSaving(async () => {
      const restoreCart = cart ? takeCart(businessId) : undefined
      const restoreDraft = session.take()
      const result = await saveQuoteAction(quoteId, { ...values, discount: effectiveDiscount }).catch((error) => {
        // Al guardar bien, la acción lleva a la cotización: eso no es un fallo.
        unstable_rethrow(error)
        return { error: 'No se pudo confirmar. Revisa tu conexión y mira en Cotizaciones si quedó guardada.' }
      })
      if (result?.error) {
        restoreCart?.()
        restoreDraft()
        toast.error(result.error)
      }
    })
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex max-w-4xl flex-col gap-6" id="quote-form">
        <DraftSaver control={form.control} session={session} today={today} autoDiscount={groupPercent > 0} cart={cart} />
        <RemovedNotice count={initial.removed} />

        <FormField
          control={form.control}
          name="client_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cliente *</FormLabel>
              <ClientCombobox
                clients={clients}
                value={field.value}
                onSelect={handleSelectClient}
                onCreate={(client) => {
                  addClient(client)
                  handleSelectClient(client)
                }}
              />
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="valid_until"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Vigente hasta *</FormLabel>
              <FormControl>
                <Input type="date" min={today} className="w-full sm:w-56" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium leading-none">Productos *</p>
          {fields.map((item, index) => (
            <SaleItemRow
              key={item.id}
              index={index}
              // La fila solo usa `items`, que es igual en ventas y cotizaciones.
              control={form.control as unknown as Control<SaleFormData>}
              products={products}
              currency={currency}
              quantity={Number(items[index]?.quantity) || 0}
              unitPrice={Number(items[index]?.unit_price) || 0}
              onSelectProduct={handleSelectProduct}
              onRemove={() => remove(index)}
              canRemove={fields.length > 1}
            />
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            id="add-quote-item"
            onClick={() => append(BLANK_ITEM)}
          >
            <Plus className="size-4" />
            Agregar línea
          </Button>
        </div>

        <div className="ml-auto flex w-full max-w-xs flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--border)] p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="tabular-nums">{formatCurrency(subtotal, currency)}</span>
          </div>
          <FormField
            control={form.control}
            name="discount"
            render={({ field }) => (
              <FormItem className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <FormLabel className="text-muted-foreground">
                  Descuento
                  {groupPercent > 0 && <span className="ml-1 text-primary">({groupPercent}% grupo)</span>}
                </FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className="w-28"
                    {...field}
                    value={groupPercent > 0 ? groupDiscount : field.value}
                    onChange={(event) => {
                      setGroupPercent(0)
                      field.onChange(event)
                    }}
                  />
                </FormControl>
                <FormMessage className="w-full" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="shipping_cost"
            render={({ field }) => (
              <FormItem className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <FormLabel className="text-muted-foreground">Envío</FormLabel>
                <FormControl>
                  <Input type="number" min={0} step="0.01" className="w-28" {...field} />
                </FormControl>
                <FormMessage className="w-full" />
              </FormItem>
            )}
          />
          <div className="flex items-center justify-between border-t border-[var(--border)] pt-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatCurrency(total, currency)}</span>
          </div>
        </div>

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notas para el cliente</FormLabel>
              <FormControl>
                <Textarea placeholder="Aparecen en el PDF de la cotización" rows={2} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" id="quote-form-submit" disabled={saving} className="self-start">
          {saving ? 'Guardando...' : 'Guardar cotización'}
        </Button>
      </form>
    </Form>
  )
}
