'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, useWatch, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { createSaleAction } from '@/app/dashboard/sales/actions'
import { useNewClients, type ClientOption } from '@/components/forms/client-combobox'
import { DraftBoundary, DraftSaver, DraftStatus, RemovedNotice, saleDraftKey, type DraftSession } from '@/components/forms/form-draft'
import type { ProductOption } from '@/components/forms/sale-item-row'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { trackEvent } from '@/lib/analytics/gtag'
import { REPURCHASE_CART } from '@/lib/catalog-cart'
import { reviveItems, type Draft } from '@/lib/form-draft'
import { findShortages } from '@/lib/inventory'
import type { ProductLine } from '@/lib/product-lines'
import {
  TERMS,
  addProduct,
  changeQuantity,
  firstInstallment,
  moveDueDate,
  payModeOf,
  percentOf,
  quantityOf,
  removeProduct,
  type BagItem,
  type LastPurchase,
  type PayMode,
} from '@/lib/sale-bag'
import { removeSaleDraft, writeSaleDraft } from '@/lib/sale-drafts'
import { addDaysISO } from '@/lib/time'
import { takeCart } from '@/lib/use-catalog-cart'
import { formatCurrency } from '@/lib/utils'
import { saleSchema, type SaleFormData } from '@/lib/validations/sale'
import { BagSheet } from './bag-sheet'
import { CheckoutSheet } from './checkout-sheet'
import { ClientSheet, ClientStrip } from './client-picker'
import { LineSheet, ProductPicker } from './product-picker'

type Props = {
  businessId: string
  clients: ClientOption[]
  products: ProductOption[]
  /** Unidades vendidas por producto en los últimos 90 días. */
  sold: Record<string, number>
  lastPurchases: Record<string, LastPurchase>
  currency: string
  /** Hoy en la zona horaria del negocio. */
  today: string
  /** Cliente ya elegido al llegar desde su ficha. */
  initialClient?: ClientOption
  /** Selección del catálogo que llegó en la dirección: al guardar se vacía, salvo que venga de Recompras. */
  cart?: string
  initialItems: BagItem[]
  /** Borrador de la cuenta que se eligió abrir. */
  openedDraft?: Draft<SaleFormData>
}

/** Abajo taparían el botón de cobrar. */
const TOP = { position: 'top-center' } as const
const DEFAULT_TERM = TERMS[1]
const BLANK_ITEM: BagItem = { description: '', quantity: 1, unit_price: 0 }

const creditDue = (client: ClientOption | undefined, saleDate: string) =>
  client && client.credit_days > 0 ? addDaysISO(saleDate, client.credit_days) : ''

/** Los datos con los que abre la venta: la bolsa vacía, o la que quedó sin terminar. */
function startingSale(
  { clients, products, today, initialClient, cart, initialItems }: Props,
  draft: Draft<SaleFormData> | null,
) {
  const blank: SaleFormData = {
    client_id: initialClient?.id ?? '',
    sale_type: 'cash',
    sale_date: today,
    due_date: creditDue(initialClient, today),
    installments: 1,
    installment_frequency: 'biweekly',
    discount: 0,
    shipping_cost: initialClient?.shipping_cost ?? 0,
    payment_method: 'cash',
    notes: '',
    items: initialItems,
  }
  const fromGroup = (initialClient?.discount_percent ?? 0) > 0
  if (!draft) return { values: blank, autoDiscount: fromGroup, percent: undefined, removed: 0 }

  const saved = draft.values
  const { items, removed } = reviveItems(
    saved.items,
    new Set(products.map((p) => p.id)),
    draft.cart === cart ? [] : initialItems,
    BLANK_ITEM,
  )
  const values = { ...blank, ...saved, items: items.filter((item) => item.description) }
  let autoDiscount = draft.autoDiscount ?? false
  let percent = draft.discountPercent
  const client = clients.find((c) => c.id === saved.client_id)
  if (!client) {
    // Sin cliente todavía, o ya no existe: valen las condiciones del que se acaba de elegir.
    values.client_id = blank.client_id
    autoDiscount = fromGroup
    if (initialClient) {
      values.discount = 0
      percent = undefined
      values.shipping_cost = blank.shipping_cost
      values.due_date = blank.due_date || saved.due_date
    }
  }
  if (saved.sale_date === draft.today) {
    values.due_date = moveDueDate(values, today, client?.credit_days ?? 0)
    values.sale_date = today
  }
  return { values, autoDiscount, percent, removed }
}

export function SaleBagForm(props: Props) {
  return (
    <DraftBoundary<SaleFormData>
      storageKey={saleDraftKey(props.businessId)}
      label="la venta"
      clientId={props.initialClient?.id}
      account={{
        write: (draft) => writeSaleDraft(props.businessId, draft),
        remove: removeSaleDraft,
      }}
      opened={props.openedDraft}
    >
      {(session) => <Bag {...props} session={session} />}
    </DraftBoundary>
  )
}

type View =
  | { name: 'client'; creating?: boolean; thenPay?: boolean }
  | { name: 'line'; line: ProductLine<ProductOption> }
  | { name: 'bag' }
  | { name: 'pay' }

function Bag({ session, ...props }: Props & { session: DraftSession<SaleFormData> }) {
  const { businessId, products, currency, today, lastPurchases } = props
  const [clients, addClient] = useNewClients(props.clients)
  const cart = props.cart ?? session.draft?.cart
  const router = useRouter()
  const [initial] = useState(() => startingSale(props, session.draft))
  // Reintentar la misma venta no la duplica; cambiarla crea otra.
  const [attempt, setAttempt] = useState(session.draft?.attempt ?? { key: '', id: '' })
  const [submitting, setSubmitting] = useState(false)
  const [autoDiscount, setAutoDiscount] = useState(initial.autoDiscount)
  const [percent, setPercent] = useState(initial.percent)
  // Que ya pagó no se da por hecho: hay que tocarlo.
  const [mode, setMode] = useState<PayMode | null>(initial.values.sale_type === 'credit' ? payModeOf(initial.values) : null)
  // El contenido se conserva mientras la hoja se cierra.
  const [view, setView] = useState<View>({ name: 'bag' })
  const [open, setOpen] = useState(false)

  const form = useForm<SaleFormData>({
    // z.coerce hace que el tipo de entrada del resolver no sea SaleFormData; en la práctica es seguro.
    resolver: zodResolver(saleSchema) as Resolver<SaleFormData>,
    defaultValues: initial.values,
  })
  const { control, getValues, setValue } = form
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
  // Las recientes primero; quien se acaba de crear, antes que todas.
  const recent = clients
    .filter((c) => lastPurchases[c.id] || !props.clients.includes(c))
    .sort((a, b) => (lastPurchases[b.id]?.date ?? '9').localeCompare(lastPurchases[a.id]?.date ?? '9'))
  const listed = [...recent, ...clients.filter((c) => !recent.includes(c))]

  const units = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0)
  const groupPercent = client?.discount_percent ?? 0
  const activePercent = autoDiscount ? groupPercent : percent
  const discount = activePercent ? percentOf(subtotal, activePercent) : Math.min(typedDiscount, subtotal)
  const total = subtotal - discount + shipping

  function show(next: View) {
    setView(next)
    setOpen(true)
  }

  function setItems(next: BagItem[]) {
    setValue('items', next)
    if (next.length > 0 || items.length === 0) return
    setOpen(false)
    toast('Tu bolsa quedó vacía', { ...TOP, action: { label: 'Deshacer', onClick: () => setValue('items', items) } })
  }

  function selectClient(next: ClientOption) {
    // Lo que traía el grupo anterior se va con él; lo escrito a mano se queda.
    if (next.discount_percent > 0) {
      setAutoDiscount(true)
      setPercent(undefined)
      setValue('discount', 0)
    } else {
      setAutoDiscount(false)
    }
    if (next.shipping_cost > 0 || (client && shipping === client.shipping_cost)) setValue('shipping_cost', next.shipping_cost)
    const due = creditDue(next, getValues('sale_date'))
    if (due && mode !== 'parts') setValue('due_date', due)
    setValue('client_id', next.id)
    if (open && view.name === 'client' && view.thenPay) show({ name: 'pay' })
    else setOpen(false)
  }

  function changeMode(next: PayMode) {
    if (next === mode) return
    const saleDate = getValues('sale_date')
    setMode(next)
    setValue('sale_type', next === 'now' ? 'cash' : 'credit')
    setValue('installments', next === 'parts' ? 3 : 1)
    if (next === 'later') setValue('due_date', creditDue(client, saleDate) || addDaysISO(saleDate, DEFAULT_TERM))
    if (next === 'parts') setValue('due_date', firstInstallment(saleDate, getValues('installment_frequency')))
  }

  function changeSaleDate(date: string) {
    setValue('due_date', moveDueDate(getValues(), date, client?.credit_days ?? 0))
    setValue('sale_date', date)
  }

  function setDiscount(next: { percent?: number; amount?: number }) {
    setAutoDiscount(false)
    setPercent(next.percent)
    setValue('discount', next.amount ?? 0)
  }

  async function onSubmit(values: SaleFormData) {
    setSubmitting(true)
    const sale = { ...values, discount }
    const key = JSON.stringify(sale)
    const saleId = attempt.key === key ? attempt.id : crypto.randomUUID()
    setAttempt({ key, id: saleId })

    // El borrador se elimina junto con el registro: nada debe volver a subirlo.
    await session.sync?.pause()
    const restoreCart = cart && !cart.startsWith(REPURCHASE_CART) ? takeCart(businessId) : undefined
    const result = await createSaleAction(saleId, sale, session.id).catch(() => ({
      error: 'No se pudo confirmar la venta. Revisa tu conexión y toca «Confirmar venta» otra vez; no se duplicará.',
    }))

    if ('error' in result) {
      restoreCart?.()
      session.sync?.resume()
      toast.error(result.error, TOP)
      setSubmitting(false)
      return
    }

    session.take()
    toast.dismiss()
    trackEvent('sale_created', { sale_type: values.sale_type })
    router.replace(`/dashboard/sales/${result.id}/lista`)
  }

  const submit = form.handleSubmit(onSubmit, (errors) => {
    const messages = [errors.client_id, errors.due_date, errors.installments, errors.items?.root, errors.items].flatMap((e) => e?.message ?? [])
    toast.error(messages[0] ?? 'Revisa las cantidades y los precios de la bolsa.', TOP)
  })

  const bag = {
    items,
    currency,
    onAdd: (product: ProductOption) => setItems(addProduct(items, product)),
    onRemove: (productId: string) => setItems(removeProduct(items, productId)),
  }

  return (
    <div className="flex flex-col gap-6" id="sale-form">
      <DraftSaver
        control={control}
        session={session}
        today={today}
        autoDiscount={autoDiscount}
        discountPercent={percent}
        cart={cart}
        total={total}
        attempt={attempt}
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
      <DraftStatus sync={session.sync} />

      {units > 0 && (
        <>
          {/* La barra va fija: deja libre el espacio que tapa. */}
          <div className="h-20" aria-hidden />
          <div
            id="sale-bar"
            className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-3 z-30 mx-auto flex max-w-2xl gap-2 rounded-3xl bg-white p-2 shadow-[0_8px_32px_rgba(15,23,42,0.22)] ring-1 ring-[var(--border)] md:left-[calc(var(--sidebar-width)+3rem)] md:right-12"
          >
            <button
              type="button"
              onClick={() => show({ name: 'bag' })}
              aria-label={`Ver la bolsa: ${units} ${units === 1 ? 'producto' : 'productos'}`}
              className="relative flex size-14 shrink-0 items-center justify-center rounded-2xl bg-slate-100"
              id="open-bag"
            >
              <ShoppingBag className="size-6" />
              <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-[13px] font-bold tabular-nums text-primary-foreground">
                {units}
              </span>
            </button>
            <button
              type="button"
              id="charge"
              onClick={() => show(client ? { name: 'pay' } : { name: 'client', thenPay: true })}
              className="h-14 min-w-0 flex-1 rounded-2xl bg-primary px-4 text-lg font-semibold tabular-nums text-primary-foreground hover:bg-[var(--brand-600)]"
            >
              Cobrar {formatCurrency(total, currency)}
            </button>
          </div>
        </>
      )}

      <Sheet open={open} onOpenChange={(next) => !submitting && setOpen(next)}>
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
          {view.name === 'bag' && (
            <BagSheet
              items={items}
              products={products}
              currency={currency}
              total={total}
              onQuantity={(index, change) => setItems(changeQuantity(items, index, change))}
              onPrice={(index, price) => setItems(items.map((item, i) => (i === index ? { ...item, unit_price: price } : item)))}
              onCharge={() => show(client ? { name: 'pay' } : { name: 'client', thenPay: true })}
            />
          )}
          {view.name === 'pay' && (
            <CheckoutSheet
              form={form}
              clientName={client?.name ?? ''}
              mode={mode}
              onMode={changeMode}
              subtotal={subtotal}
              discount={{ amount: discount, percent: activePercent, fromGroup: autoDiscount, groupPercent }}
              total={total}
              currency={currency}
              today={today}
              creditDays={client?.credit_days ?? 0}
              shortages={findShortages(items, products)}
              submitting={submitting}
              onPercent={(next) => (next && next === groupPercent ? setAutoDiscount(true) : setDiscount({ percent: next }))}
              onDiscountAmount={(amount) => setDiscount({ amount })}
              onSaleDate={changeSaleDate}
              onSubmit={() => void submit()}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
