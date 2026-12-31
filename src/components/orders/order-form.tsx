'use client'

import { useState, useTransition } from 'react'
import { unstable_rethrow } from 'next/navigation'
import { useFieldArray, useForm, useWatch, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { saveOrderAction } from '@/app/dashboard/orders/actions'
import { DraftBoundary, DraftSaver, RemovedNotice, type DraftSession } from '@/components/forms/form-draft'
import { OrderItemRow } from '@/components/orders/order-item-row'
import { SummaryRow } from '@/components/quotes/quote-lines'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { DiscountCard } from '@/components/orders/discount-card'
import type { DiscountTier } from '@/lib/monthly'
import { reviveItems, type Draft } from '@/lib/form-draft'
import { orderTotals } from '@/lib/orders'
import { formatPoints, formatUnits, type Quarter } from '@/lib/points'
import type { OrderProduct } from '@/lib/supabase/get-order'
import { orderSchema, type OrderFormData } from '@/lib/validations/order'
import { takeCart } from '@/lib/use-catalog-cart'
import { formatCurrency } from '@/lib/utils'

const BLANK_ITEM: OrderFormData['items'][number] = {
  product_id: '',
  description: '',
  quantity: 1,
  unit_price: 0,
  unit_points: null,
}

type OrderFormProps = {
  orderId: string
  /** Un pedido nuevo se conserva aunque se salga sin guardar. */
  isNew?: boolean
  businessId: string
  /** Selección del catálogo que llegó en la dirección: al guardar se vacía. */
  cart?: string
  products: OrderProduct[]
  quarters: Quarter[]
  today: string
  currency: string
  /** Descuentos del programa; vacío si no se conocen. */
  tiers: DiscountTier[]
  /** Lo ya pedido en cada mes, sin este pedido. */
  otherOrders: Record<string, number>
  defaultValues: OrderFormData
}

function startingOrder({ products, today, cart, defaultValues }: OrderFormProps, draft: Draft<OrderFormData> | null) {
  if (!draft) return { values: defaultValues, removed: 0 }
  const saved = draft.values
  const { items, removed } = reviveItems(
    saved.items,
    new Set(products.map((p) => p.id)),
    cart && draft.cart !== cart ? defaultValues.items : [],
    BLANK_ITEM,
  )
  const values = { ...defaultValues, ...saved, items }
  if (saved.order_date === draft.today) values.order_date = today
  return { values, removed }
}

export function OrderForm(props: OrderFormProps) {
  return (
    <DraftBoundary<OrderFormData>
      storageKey={props.isNew ? `pedido-en-curso:${props.businessId}` : null}
      label="el pedido"
    >
      {(session) => <OrderFormFields {...props} session={session} />}
    </DraftBoundary>
  )
}

function OrderFormFields({ session, ...props }: OrderFormProps & { session: DraftSession<OrderFormData> }) {
  const { businessId, products, quarters, today, currency, tiers, otherOrders } = props
  const cart = props.cart ?? session.draft?.cart
  const [initial] = useState(() => startingOrder(props, session.draft))
  // El mismo pedido retomado conserva su id: guardarlo dos veces no lo duplica.
  const [attempt] = useState(session.draft?.attempt ?? { key: '', id: props.orderId })
  const [saving, startSaving] = useTransition()
  const form = useForm<OrderFormData>({
    // z.coerce separa el tipo de entrada del de salida; en ejecución es el mismo formulario.
    resolver: zodResolver(orderSchema) as Resolver<OrderFormData>,
    defaultValues: initial.values,
  })
  const { isSubmitted } = form.formState
  const { fields, append, remove, update } = useFieldArray({ control: form.control, name: 'items' })
  const [items, orderDate, discount] = useWatch({ control: form.control, name: ['items', 'order_date', 'discount_percent'] })

  const totals = orderTotals(items, Number(discount) || 0)
  const quarter = quarters.find((q) => q.startsOn <= orderDate && orderDate <= q.endsOn)
  const newTotal = (quarter?.total ?? 0) + totals.points

  function handleSelectProduct(index: number, product: OrderProduct) {
    update(index, {
      ...form.getValues(`items.${index}`),
      product_id: product.id,
      description: product.name,
      unit_price: product.default_price,
      unit_points: product.points,
    })
    // `update` no revalida: sin esto, los avisos del intento anterior se quedan en pantalla.
    if (isSubmitted) void form.trigger('items')
  }

  const submit = (received: boolean) =>
    form.handleSubmit((values) => {
      startSaving(async () => {
        const restoreCart = cart ? takeCart(businessId) : undefined
        const restoreDraft = session.take()
        const result = await saveOrderAction(attempt.id, values, received).catch((error) => {
          // Al guardar bien, la acción lleva al pedido: eso no es un fallo.
          unstable_rethrow(error)
          return { error: 'No se pudo confirmar. Revisa tu conexión y mira en Pedidos si quedó guardado.' }
        })
        if (result?.error) {
          restoreCart?.()
          restoreDraft()
          toast.error(result.error)
        }
      })
    })

  return (
    <Form {...form}>
      <form
        onSubmit={submit(true)}
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
        id="order-form"
      >
        <div className="flex flex-col gap-6">
          <DraftSaver control={form.control} session={session} today={today} cart={cart} attempt={attempt} />
          <RemovedNotice count={initial.removed} />

          <div className="grid grid-cols-2 items-start gap-4">
            <FormField
              control={form.control}
              name="order_date"
              render={({ field }) => (
                <FormItem className="min-w-0">
                  <FormLabel>Fecha del pedido *</FormLabel>
                  <FormControl>
                    <Input type="date" max={today} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="discount_percent"
              render={({ field }) => (
                <FormItem className="min-w-0">
                  <FormLabel>Tu descuento (%)</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} max={99.99} step="0.01" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium leading-none">Productos *</p>
            {fields.map((item, index) => (
              <OrderItemRow
                key={item.id}
                index={index}
                control={form.control}
                products={products}
                currency={currency}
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
              id="add-order-item"
              onClick={() => append(BLANK_ITEM)}
            >
              <Plus className="size-4" />
              Agregar producto
            </Button>
          </div>

          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notas</FormLabel>
                <FormControl>
                  <Textarea placeholder="Ej: número de factura o promoción" rows={2} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex flex-col gap-6">
          <QuoteCard title="Lo que pagas">
            <SummaryRow label="Precio a clientes" value={formatCurrency(totals.subtotal, currency)} />
            <SummaryRow label="Tu descuento" value={`−${formatCurrency(totals.subtotal - totals.total, currency)}`} />
            <div className="flex justify-between border-t border-[var(--border)] pt-3 text-base font-bold">
              <span>Total del pedido</span>
              <span className="tabular-nums">{formatCurrency(totals.total, currency)}</span>
            </div>
          </QuoteCard>

          {tiers.length > 0 && (
            <DiscountCard
              tiers={tiers}
              orderAmount={totals.subtotal}
              otherAmount={otherOrders[orderDate?.slice(0, 7)] ?? 0}
              discount={Number(discount) || 0}
              currency={currency}
              onApply={(percent) => form.setValue('discount_percent', percent, { shouldDirty: true, shouldValidate: true })}
            />
          )}

          {(quarter || totals.points > 0) && (
            <QuoteCard title="Con este pedido" id="order-impact">
              <SummaryRow label="Puntos que suma" value={`+${formatPoints(totals.points)}`} />
              {quarter ? (
                <>
                  <SummaryRow label="Tu trimestre queda en" value={`${formatPoints(newTotal)} de ${formatPoints(quarter.goal)}`} />
                  <SummaryRow label="Te faltarían" value={formatPoints(Math.max(quarter.goal - newTotal, 0))} />
                </>
              ) : (
                <p className="text-[var(--text-secondary)]">La fecha del pedido no está en ningún trimestre que hayas definido.</p>
              )}
            </QuoteCard>
          )}

          <div className="flex flex-col gap-3">
            <Button type="submit" size="lg" className="w-full" disabled={saving} id="save-received-order">
              {saving ? 'Guardando...' : 'Guardar pedido recibido'}
            </Button>
            <Button type="button" variant="outline" className="h-11 w-full" disabled={saving} onClick={submit(false)} id="save-pending-order">
              Guardar, aún no llega
            </Button>
            <p className="text-xs text-[var(--text-secondary)]">
              Al recibirlo entran {formatUnits(totals.units)} a tus existencias, en los productos que controlan inventario, y
              se actualiza el costo de cada producto.
            </p>
          </div>
        </div>
      </form>
    </Form>
  )
}
