"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  useForm,
  useFieldArray,
  useWatch,
  type Resolver,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus, CalendarIcon } from "lucide-react";
import { saleSchema, type SaleFormData } from "@/lib/validations/sale";
import { createSaleAction } from "@/app/dashboard/sales/actions";
import { trackEvent } from "@/lib/analytics/gtag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  ClientCombobox,
  useNewClients,
  type ClientOption,
} from "@/components/forms/client-combobox";
import {
  SaleItemRow,
  type ProductOption,
} from "@/components/forms/sale-item-row";
import {
  DraftBoundary,
  DraftSaver,
  DraftStatus,
  RemovedNotice,
  saleDraftKey,
  type DraftSession,
} from "@/components/forms/form-draft";
import { reviveItems, type Draft } from "@/lib/form-draft";
import { removeSaleDraft, writeSaleDraft } from "@/lib/sale-drafts";
import { PAYMENT_METHOD_OPTIONS } from "@/lib/constants";
import {
  INSTALLMENT_FREQUENCIES,
  MAX_INSTALLMENTS,
  buildInstallmentPlan,
} from "@/lib/installments";
import { findShortages, formatUnits } from "@/lib/inventory";
import { addDaysISO } from "@/lib/time";
import { REPURCHASE_CART } from "@/lib/catalog-cart";
import { takeCart } from "@/lib/use-catalog-cart";
import { formatCurrency, formatDate, getPaymentMethodLabel } from "@/lib/utils";

/** Condiciones del grupo del cliente que cambian la venta. */
function groupDefaults(client: ClientOption | undefined, saleDate: string) {
  const creditDays = Number(client?.credit_days) || 0
  return {
    autoDiscount: (Number(client?.discount_percent) || 0) > 0,
    shippingCost: Number(client?.shipping_cost) || 0,
    dueDate: creditDays > 0 && saleDate ? addDaysISO(saleDate, creditDays) : null,
  }
}

const BLANK_ITEM: SaleFormData["items"][number] = { description: "", quantity: 1, unit_price: 0 }

type SaleFormProps = {
  businessId: string
  clients: ClientOption[]
  products: ProductOption[]
  currency: string
  /** Hoy en la zona horaria del negocio. */
  today: string
  /** Cliente ya elegido al llegar desde su ficha. */
  initialClient?: ClientOption
  /** Selección del catálogo que llegó en la dirección: al guardar se vacía, salvo que venga de Recompras. */
  cart?: string
  initialItems?: SaleFormData['items']
  /** Borrador de la cuenta que se eligió abrir. */
  openedDraft?: Draft<SaleFormData>
}

/** Los datos con los que abre el formulario: vacío, o la venta que quedó sin terminar. */
function startingSale(
  { clients, products, today, initialClient, cart, initialItems = [] }: SaleFormProps,
  draft: Draft<SaleFormData> | null,
) {
  const group = groupDefaults(initialClient, today)
  const blank: SaleFormData = {
    client_id: initialClient?.id ?? "",
    sale_type: "cash",
    sale_date: today,
    due_date: group.dueDate ?? "",
    installments: 1,
    installment_frequency: "monthly",
    discount: 0,
    shipping_cost: group.shippingCost,
    payment_method: "cash",
    notes: "",
    items: initialItems.length > 0 ? initialItems : [BLANK_ITEM],
  }
  if (!draft) return { values: blank, autoDiscount: group.autoDiscount, removed: 0 }

  const saved = draft.values
  const { items, removed } = reviveItems(
    saved.items,
    new Set(products.map((p) => p.id)),
    draft.cart === cart ? [] : initialItems,
    BLANK_ITEM,
  )
  const values = { ...blank, ...saved, items }
  let autoDiscount = draft.autoDiscount ?? false
  const client = clients.find((c) => c.id === saved.client_id)
  if (!client) {
    // Sin cliente todavía, o ya no existe: valen las condiciones del que se acaba de elegir.
    values.client_id = blank.client_id
    if (initialClient) {
      values.discount = 0
      values.shipping_cost = group.shippingCost
      values.due_date = blank.due_date || saved.due_date
      autoDiscount = group.autoDiscount
    }
  }
  if (saved.sale_date === draft.today) {
    values.sale_date = today
    const dueDate = groupDefaults(client, draft.today).dueDate
    if (dueDate && saved.due_date === dueDate) values.due_date = groupDefaults(client, today).dueDate ?? ""
  }
  return { values, autoDiscount, removed }
}

export function SaleForm(props: SaleFormProps) {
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
      {(session) => <SaleFormFields {...props} session={session} />}
    </DraftBoundary>
  )
}

function SaleFormFields({ session, ...props }: SaleFormProps & { session: DraftSession<SaleFormData> }) {
  const { businessId, products, currency, today } = props
  const [clients, addClient] = useNewClients(props.clients)
  const cart = props.cart ?? session.draft?.cart
  const router = useRouter()
  const [initial] = useState(() => startingSale(props, session.draft))
  // Reintentar la misma venta no la duplica; cambiarla crea otra.
  const [attempt, setAttempt] = useState(session.draft?.attempt ?? { key: '', id: '' })
  const [submitting, setSubmitting] = useState(false)
  const [autoDiscount, setAutoDiscount] = useState(initial.autoDiscount)

  const form = useForm<SaleFormData>({
    // z.coerce fields make the resolver's input type diverge from SaleFormData; cast is safe at runtime.
    resolver: zodResolver(saleSchema) as Resolver<SaleFormData>,
    defaultValues: initial.values,
  });

  const { fields, append, remove, update } = useFieldArray({
    control: form.control,
    name: "items",
  });
  const saleType = useWatch({ control: form.control, name: "sale_type" });
  const clientId = useWatch({ control: form.control, name: "client_id" });
  const discount = useWatch({ control: form.control, name: "discount" }) || 0;
  const shipping = useWatch({ control: form.control, name: "shipping_cost" }) || 0;
  const items = useWatch({ control: form.control, name: "items" });
  const dueDate = useWatch({ control: form.control, name: "due_date" });
  const frequency = useWatch({
    control: form.control,
    name: "installment_frequency",
  });
  const installments = Number(
    useWatch({ control: form.control, name: "installments" }),
  );

  const shortages = findShortages(
    items.map((item) => ({ ...item, quantity: Number(item.quantity) || 0 })),
    products,
  );

  const selectedClient = clients.find((c) => c.id === clientId);
  const subtotal = items.reduce(
    (sum, item) =>
      sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
    0,
  );
  const groupPercent = selectedClient ? Number(selectedClient.discount_percent) || 0 : 0;
  const effectiveDiscount = autoDiscount
    ? Math.round((subtotal * groupPercent) / 100 * 100) / 100
    : Number(discount);
  const total = Math.max(subtotal - effectiveDiscount + Number(shipping), 0);
  const hasPlan = saleType === "credit" && installments > 1;
  const plan =
    hasPlan &&
    dueDate &&
    Number.isInteger(installments) &&
    installments <= MAX_INSTALLMENTS
      ? buildInstallmentPlan({
          total,
          count: installments,
          firstDueDate: dueDate,
          frequency,
        })
      : [];

  function applyGroupDefaults(client: ClientOption) {
    const { autoDiscount, shippingCost, dueDate } = groupDefaults(client, form.getValues("sale_date"))
    setAutoDiscount(autoDiscount)
    form.setValue("discount", 0)
    form.setValue("shipping_cost", shippingCost)
    if (dueDate) form.setValue("due_date", dueDate)
  }

  function handleSelectClient(client: ClientOption) {
    form.setValue("client_id", client.id, { shouldValidate: true })
    applyGroupDefaults(client)
  }

  function handleSelectProduct(index: number, product: ProductOption) {
    update(index, {
      ...form.getValues(`items.${index}`),
      product_id: product.id,
      description: product.name,
      unit_price: product.default_price,
    });
  }

  async function onSubmit(values: SaleFormData) {
    setSubmitting(true);
    const sale = { ...values, discount: effectiveDiscount };
    const key = JSON.stringify(sale);
    const saleId = attempt.key === key ? attempt.id : crypto.randomUUID();
    setAttempt({ key, id: saleId });

    // El borrador se elimina junto con el registro: nada debe volver a subirlo.
    await session.sync?.pause();
    const restoreCart = cart && !cart.startsWith(REPURCHASE_CART) ? takeCart(businessId) : undefined;
    const result = await createSaleAction(saleId, sale, session.id).catch(() => ({
      error: "No se pudo confirmar la venta. Revisa tu conexión y toca «Registrar venta» otra vez; no se duplicará.",
    }));

    if ('error' in result) {
      restoreCart?.();
      session.sync?.resume();
      toast.error(result.error);
      setSubmitting(false);
      return;
    }

    session.take();
    toast.success("Venta registrada");
    trackEvent("sale_created", { sale_type: values.sale_type });
    router.push(`/dashboard/sales/${result.id}`);
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-6"
        id="sale-form"
      >
        <DraftSaver
          control={form.control}
          session={session}
          today={today}
          autoDiscount={autoDiscount}
          cart={cart}
          total={total}
          attempt={attempt}
        />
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
          name="sale_type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tipo de venta</FormLabel>
              <Tabs
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value)
                  if (
                    value === "credit" &&
                    !form.getValues("due_date") &&
                    selectedClient
                  ) {
                    const creditDays = Number(selectedClient.credit_days) || 0
                    if (creditDays > 0) {
                      const saleDate = form.getValues("sale_date")
                      if (saleDate) {
                        const due = new Date(`${saleDate}T00:00:00`)
                        due.setDate(due.getDate() + creditDays)
                        form.setValue("due_date", due.toISOString().split("T")[0])
                      }
                    }
                  }
                }}
              >
                <TabsList>
                  <TabsTrigger value="cash" id="sale-type-cash">
                    Contado
                  </TabsTrigger>
                  <TabsTrigger value="credit" id="sale-type-credit">
                    Crédito
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="sale_date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Fecha de venta</FormLabel>
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      className="w-full justify-start font-normal sm:w-64"
                    />
                  }
                >
                  <CalendarIcon className="mr-2 size-4" />
                  {field.value
                    ? formatDate(field.value)
                    : "Selecciona una fecha"}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={
                      field.value
                        ? new Date(`${field.value}T00:00:00`)
                        : undefined
                    }
                    // Tocar el día ya elegido lo desmarca: la venta siempre necesita fecha.
                    onSelect={(date) =>
                      date && field.onChange(date.toISOString().split("T")[0])
                    }
                  />
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )}
        />

        {saleType === "credit" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="due_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {hasPlan
                      ? "Fecha de la primera cuota *"
                      : "Fecha de vencimiento *"}
                  </FormLabel>
                  <Popover>
                    <PopoverTrigger
                      render={
                        <Button
                          variant="outline"
                          className="w-full justify-start font-normal"
                        />
                      }
                    >
                      <CalendarIcon className="mr-2 size-4" />
                      {field.value
                        ? formatDate(field.value)
                        : "Selecciona una fecha"}
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={
                          field.value
                            ? new Date(`${field.value}T00:00:00`)
                            : undefined
                        }
                        onSelect={(date) =>
                          field.onChange(
                            date ? date.toISOString().split("T")[0] : "",
                          )
                        }
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="installments"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Número de cuotas</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      max={MAX_INSTALLMENTS}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {hasPlan && (
              <FormField
                control={form.control}
                name="installment_frequency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Frecuencia de las cuotas</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger
                          className="w-full"
                          id="installment-frequency"
                        >
                          <SelectValue>
                            {INSTALLMENT_FREQUENCIES[field.value]}
                          </SelectValue>
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(INSTALLMENT_FREQUENCIES).map(
                          ([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </div>
        )}

        <div className="flex flex-col gap-3">
          {/* Label decorativo de sección — no pertenece a un FormField, usa <p> para no romper useFormField() */}
          <p className="text-sm font-medium leading-none">Productos *</p>
          {fields.map((item, index) => (
            <SaleItemRow
              key={item.id}
              index={index}
              control={form.control}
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
            id="add-sale-item"
            onClick={() =>
              append(BLANK_ITEM)
            }
          >
            <Plus className="size-4" />
            Agregar línea
          </Button>
        </div>

        <div className="ml-auto flex w-full max-w-xs flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--border)] p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span>{formatCurrency(subtotal, currency)}</span>
          </div>
          <FormField
            control={form.control}
            name="discount"
            render={({ field }) => (
              <FormItem className="flex-row items-center justify-between gap-2 space-y-0">
                <FormLabel className="text-muted-foreground">
                  Descuento
                  {autoDiscount && (
                    <span className="ml-1 text-[var(--brand-600)]">
                      ({groupPercent}% grupo)
                    </span>
                  )}
                </FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className="w-28"
                    value={autoDiscount ? effectiveDiscount : (field.value ?? 0)}
                    onChange={(e) => {
                      setAutoDiscount(false)
                      field.onChange(e.target.value === "" ? 0 : Number(e.target.value))
                    }}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="shipping_cost"
            render={({ field }) => (
              <FormItem className="flex-row items-center justify-between gap-2 space-y-0">
                <FormLabel className="text-muted-foreground">Envío</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className="w-28"
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <div className="flex items-center justify-between border-t border-[var(--border)] pt-2 font-semibold">
            <span>Total</span>
            <span>{formatCurrency(total, currency)}</span>
          </div>
        </div>

        {plan.length > 0 && (
          <div
            id="installment-preview"
            className="ml-auto flex w-full max-w-xs flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--border)] p-4 text-sm"
          >
            <p className="font-medium">Plan de cuotas</p>
            <ol className="flex max-h-60 flex-col gap-1 overflow-y-auto">
              {plan.map((item) => (
                <li key={item.number} className="flex justify-between gap-4">
                  <span className="text-muted-foreground">
                    {item.number}. {formatDate(item.due_date)}
                  </span>
                  <span className="tabular-nums">
                    {formatCurrency(item.amount, currency)}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <FormField
          control={form.control}
          name="payment_method"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Método de pago</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-56">
                    <SelectValue>{getPaymentMethodLabel(field.value)}</SelectValue>
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {PAYMENT_METHOD_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notas</FormLabel>
              <FormControl>
                <Textarea placeholder="Notas de la venta" rows={2} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {shortages.length > 0 && (
          <div className="flex flex-col gap-1 rounded-xl bg-[var(--warning-soft)] p-4 text-sm" id="sale-shortages" role="status">
            <p className="font-medium">No te alcanzan las existencias</p>
            {shortages.map((item) => (
              <p key={item.id}>
                {item.description}: vendes {formatUnits(item.quantity)} y tienes {formatUnits(item.available)}.
              </p>
            ))}
            <p>Puedes registrar la venta, pero tu inventario quedará en negativo.</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <Button
            type="submit"
            id="sale-form-submit"
            disabled={submitting}
          >
            {submitting ? "Registrando..." : "Registrar venta"}
          </Button>
          <DraftStatus sync={session.sync} />
        </div>
      </form>
    </Form>
  );
}
