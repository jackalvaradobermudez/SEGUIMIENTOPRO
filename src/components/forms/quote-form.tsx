'use client'

import { useState, useTransition } from 'react'
import { unstable_rethrow } from 'next/navigation'
import { useForm, useWatch, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FileText } from 'lucide-react'
import { toast } from 'sonner'
import { saveQuoteAction } from '@/app/dashboard/quotes/actions'
import { useNewClients, type ClientOption } from '@/components/forms/client-combobox'
import { DraftBoundary, DraftSaver, RemovedNotice, type DraftSession } from '@/components/forms/form-draft'
import { QuoteSheet } from '@/components/quotes/quote-sheet'
import { ClientSheet, ClientStrip } from '@/components/sales/bag/client-picker'
import { LineSheet, ProductPicker } from '@/components/sales/bag/product-picker'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { reviveItems, type Draft } from '@/lib/form-draft'
import type { ProductLine } from '@/lib/product-lines'
import type { ProductOption } from '@/lib/product-option'
import { addProduct, changeQuantity, clientsByRecency, percentOf, quantityOf, removeProduct, type BagItem, type LastPurchase } from '@/lib/sale-bag'
import { takeCart } from '@/lib/use-catalog-cart'
import { formatCurrency } from '@/lib/utils'
import { quoteSchema, type QuoteFormData } from '@/lib/validations/quote'

/** Abajo taparían el botón de guardar. */
const TOP = { position: 'top-center' } as const
const BLANK_ITEM: BagItem = { description: '', quantity: 1, unit_price: 0 }

type QuoteFormProps = {
  /** Vacío es una cotización nueva: esas se conservan aunque se salga sin guardar. */
  quoteId: string | null
  businessId: string
  /** Selección del catálogo que llegó en la dirección: al guardar se vacía. */
  cart?: string
  clients: ClientOption[]
  products: ProductOption[]
  /** Unidades vendidas por producto en los últimos 90 días. */
  sold: Record<string, number>
  lastPurchases: Record<string, LastPurchase>
  today: string
  currency: string
  defaultValues: QuoteFormData
}

function startingQuote({ products, clients, today, cart, defaultValues }: QuoteFormProps, draft: Draft<QuoteFormData> | null) {
  if (!draft) return { values: defaultValues, percent: 0, removed: 0 }
  const saved = draft.values
  const { items, removed } = reviveItems(
    // Lo que se escribía en un campo quedaba guardado como texto.
    saved.items.map((item) => ({ ...item, quantity: Number(item.quantity) || 1, unit_price: Number(item.unit_price) || 0 })),
    new Set(products.map((p) => p.id)),
    cart && draft.cart !== cart ? defaultValues.items : [],
    BLANK_ITEM,
  )
  const client = clients.find((c) => c.id === saved.client_id)
  const values = { ...defaultValues, ...saved, items: items.filter((item) => item.description), client_id: client?.id ?? '' }
  if (saved.valid_until < today) values.valid_until = defaultValues.valid_until
  return { values, percent: draft.autoDiscount ? (client?.discount_percent ?? 0) : (draft.discountPercent ?? 0), removed }
}

export function QuoteForm(props: QuoteFormProps) {
  return (
    <DraftBoundary<QuoteFormData>
      storageKey={props.quoteId ? null : `cotizacion-en-curso:${props.businessId}`}
      label="la cotización"
    >
      {(session) => <QuoteBag {...props} session={session} />}
    </DraftBoundary>
  )
}

type View =
  | { name: 'client'; creating?: boolean; thenReview?: boolean }
  | { name: 'line'; line: ProductLine<ProductOption> }
  | { name: 'review' }

/** Se arma igual que una venta: para quién es, tocar las fotos y revisar. */
function QuoteBag({ session, ...props }: QuoteFormProps & { session: DraftSession<QuoteFormData> }) {
  const { quoteId, businessId, products, today, currency, lastPurchases } = props
  const [clients, addClient] = useNewClients(props.clients)
  const cart = props.cart ?? session.draft?.cart
  const [initial] = useState(() => startingQuote(props, session.draft))
  const [saving, startSaving] = useTransition()
  // Sigue al subtotal hasta que se escribe un valor a mano.
  const [percent, setPercent] = useState(initial.percent)
  // El contenido se conserva mientras la hoja se cierra.
  const [view, setView] = useState<View>({ name: 'review' })
  const [open, setOpen] = useState(false)

  const form = useForm<QuoteFormData>({
    // z.coerce separa el tipo de entrada del de salida; en ejecución es el mismo formulario.
    resolver: zodResolver(quoteSchema) as Resolver<QuoteFormData>,
    defaultValues: initial.values,
  })
  const { control, setValue } = form
  const items = useWatch({ control, name: 'items' })
  const clientId = useWatch({ control, name: 'client_id' })
  const typedDiscount = Number(useWatch({ control, name: 'discount' })) || 0
  const shipping = Number(useWatch({ control, name: 'shipping_cost' })) || 0

  const client = clients.find((c) => c.id === clientId)
  const last = lastPurchases[clientId]
  const productById = new Map(products.map((p) => [p.id, p]))
  const repeat = [...new Set(last?.productIds)].flatMap((id) => {
    const product = productById.get(id)
    return product && quantityOf(items, id) === 0 ? [product] : []
  })
  const listed = clientsByRecency(clients, props.clients, lastPurchases)

  const units = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
  const discount = percent > 0 ? percentOf(subtotal, percent) : typedDiscount
  const total = Math.max(subtotal - discount + shipping, 0)

  function show(next: View) {
    setView(next)
    setOpen(true)
  }

  function setItems(next: BagItem[]) {
    setValue('items', next)
    if (next.length > 0 || items.length === 0) return
    setOpen(false)
    toast('Quitaste todos los productos', { ...TOP, action: { label: 'Deshacer', onClick: () => setValue('items', items) } })
  }

  function selectClient(next: ClientOption) {
    if (next.id !== clientId) {
      setValue('client_id', next.id)
      setPercent(next.discount_percent)
      setValue('discount', 0)
      setValue('shipping_cost', next.shipping_cost)
    }
    if (open && view.name === 'client' && view.thenReview) show({ name: 'review' })
    else setOpen(false)
  }

  function onSubmit(values: QuoteFormData) {
    startSaving(async () => {
      const restoreCart = cart ? takeCart(businessId) : undefined
      const restoreDraft = session.take()
      const result = await saveQuoteAction(quoteId, { ...values, discount }).catch((error) => {
        // Al guardar bien, la acción lleva a la cotización: eso no es un fallo.
        unstable_rethrow(error)
        return { error: 'No se pudo confirmar. Revisa tu conexión y mira en Cotizaciones si quedó guardada.' }
      })
      if (result?.error) {
        restoreCart?.()
        restoreDraft()
        toast.error(result.error, TOP)
      }
    })
  }

  const submit = form.handleSubmit(onSubmit, (errors) => {
    const messages = [errors.client_id, errors.discount, errors.shipping_cost, errors.items?.root, errors.items].flatMap((e) => e?.message ?? [])
    toast.error(messages[0] ?? 'Revisa las cantidades y los precios.', TOP)
  })

  const bag = {
    items,
    currency,
    onAdd: (product: ProductOption) => setItems(addProduct(items, product)),
    onRemove: (productId: string) => setItems(removeProduct(items, productId)),
  }

  return (
    <div className="flex flex-col gap-6" id="quote-form">
      <DraftSaver
        control={control}
        session={session}
        today={today}
        autoDiscount={percent > 0 && percent === client?.discount_percent}
        discountPercent={percent || undefined}
        cart={cart}
      />
      <RemovedNotice count={initial.removed} />

      <ClientStrip
        clients={listed}
        selected={client}
        last={last}
        repeat={repeat}
        currency={currency}
        onSelect={selectClient}
        onSearch={() => show({ name: 'client' })}
        onCreate={() => show({ name: 'client', creating: true })}
        onRepeat={() => setItems(repeat.reduce<BagItem[]>(addProduct, items))}
      />
      <ProductPicker {...bag} products={products} sold={props.sold} onOpenLine={(line) => show({ name: 'line', line })} />

      {units > 0 && (
        <>
          {/* La barra va fija: deja libre el espacio que tapa. */}
          <div className="h-20" aria-hidden />
          <div
            id="quote-bar"
            className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-3 z-30 mx-auto flex max-w-2xl rounded-3xl bg-white p-2 shadow-[0_8px_32px_rgba(15,23,42,0.22)] ring-1 ring-[var(--border)] md:left-[calc(var(--sidebar-width)+3rem)] md:right-12"
          >
            <button
              type="button"
              id="review-quote"
              onClick={() => show(client ? { name: 'review' } : { name: 'client', thenReview: true })}
              className="flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-lg font-semibold tabular-nums text-primary-foreground hover:bg-[var(--brand-600)]"
            >
              <FileText className="size-5" aria-hidden />
              Revisar {formatCurrency(total, currency)}
            </button>
          </div>
        </>
      )}

      <Sheet open={open} onOpenChange={(next) => !saving && setOpen(next)}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto max-h-[92dvh] max-w-[480px] gap-0 rounded-t-3xl border-0! bg-white text-base outline-none!"
        >
          {view.name === 'client' && (
            <ClientSheet
              clients={listed}
              startCreating={view.creating ?? false}
              onSelect={selectClient}
              onCreated={(created) => {
                addClient(created)
                selectClient(created)
              }}
            />
          )}
          {view.name === 'line' && <LineSheet {...bag} line={view.line} />}
          {view.name === 'review' && (
            <QuoteSheet
              form={form}
              products={products}
              clientName={client?.name ?? ''}
              currency={currency}
              today={today}
              subtotal={subtotal}
              discount={discount}
              percent={percent || undefined}
              groupPercent={client?.discount_percent ?? 0}
              total={total}
              saving={saving}
              onItems={setItems}
              onQuantity={(index, change) => setItems(changeQuantity(items, index, change))}
              onPercent={(next) => {
                setPercent(next ?? 0)
                setValue('discount', 0)
              }}
              onDiscountAmount={(amount) => {
                setPercent(0)
                setValue('discount', amount)
              }}
              onSubmit={() => void submit()}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
