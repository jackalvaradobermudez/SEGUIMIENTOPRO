"use client";

import { useState } from "react";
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
import { PreviousBalanceDialog } from "@/components/clients/previous-balance-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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
  type ClientOption,
} from "@/components/forms/client-combobox";
import {
  SaleItemRow,
  type ProductOption,
} from "@/components/forms/sale-item-row";
import { PAYMENT_METHOD_OPTIONS } from "@/lib/constants";
import {
  INSTALLMENT_FREQUENCIES,
  MAX_INSTALLMENTS,
  buildInstallmentPlan,
} from "@/lib/installments";
import { takeCart } from "@/lib/use-catalog-cart";
import { formatCurrency, formatDate, getPaymentMethodLabel } from "@/lib/utils";

/** Descuento, envío y vencimiento que da el grupo del cliente. */
function groupDefaults(client: ClientOption, saleDate: string) {
  const creditDays = Number(client.credit_days) || 0
  let dueDate = ""
  if (creditDays > 0 && saleDate) {
    const due = new Date(`${saleDate}T00:00:00`)
    due.setDate(due.getDate() + creditDays)
    dueDate = due.toISOString().split("T")[0]
  }
  return {
    hasDiscount: (Number(client.discount_percent) || 0) > 0,
    shippingCost: Number(client.shipping_cost) || 0,
    dueDate,
  }
}

export function SaleForm({
  clients: initialClients,
  products,
  currency,
  cartBusinessId,
  initialItems = [],
  initialClient,
  onlyPreviousBalance = false,
}: {
  clients: ClientOption[]
  products: ProductOption[]
  currency: string
  /** Presente si los productos vienen de la selección del catálogo: al guardar se vacía. */
  cartBusinessId?: string
  initialItems?: SaleFormData['items']
  initialClient?: ClientOption
  /** Sin productos: solo cobra el saldo anterior de `initialClient`. */
  onlyPreviousBalance?: boolean
}) {
  const [submitting, setSubmitting] = useState(false)
  const [clients, setClients] = useState(initialClients)
  const [balanceOpen, setBalanceOpen] = useState(false)
  const today = new Date().toISOString().split("T")[0]
  const initialDefaults = initialClient && groupDefaults(initialClient, today)
  const [autoDiscount, setAutoDiscount] = useState(
    !onlyPreviousBalance && (initialDefaults?.hasDiscount ?? false),
  )

  const form = useForm<SaleFormData>({
    // z.coerce fields make the resolver's input type diverge from SaleFormData; cast is safe at runtime.
    resolver: zodResolver(saleSchema) as Resolver<SaleFormData>,
    defaultValues: {
      client_id: initialClient?.id ?? "",
      sale_type: onlyPreviousBalance ? "credit" : "cash",
      sale_date: today,
      due_date: initialDefaults?.dueDate ?? "",
      installments: 1,
      installment_frequency: "monthly",
      discount: 0,
      shipping_cost: onlyPreviousBalance ? 0 : (initialDefaults?.shippingCost ?? 0),
      previous_balance: onlyPreviousBalance ? (initialClient?.previous_balance ?? 0) : 0,
      payment_method: "cash",
      notes: "",
      items:
        onlyPreviousBalance || initialItems.length > 0
          ? initialItems
          : [{ description: "", quantity: 1, unit_price: 0 }],
    },
  });

  const { fields, append, remove, update } = useFieldArray({
    control: form.control,
    name: "items",
  });
  const saleType = useWatch({ control: form.control, name: "sale_type" });
  const clientId = useWatch({ control: form.control, name: "client_id" });
  const discount = useWatch({ control: form.control, name: "discount" }) || 0;
  const shipping = useWatch({ control: form.control, name: "shipping_cost" }) || 0;
  const previousBalance = useWatch({ control: form.control, name: "previous_balance" }) || 0;
  const items = useWatch({ control: form.control, name: "items" });
  const dueDate = useWatch({ control: form.control, name: "due_date" });
  const frequency = useWatch({
    control: form.control,
    name: "installment_frequency",
  });
  const installments = Number(
    useWatch({ control: form.control, name: "installments" }),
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
  const total = Math.max(subtotal - effectiveDiscount + Number(shipping), 0) + previousBalance;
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
    const defaults = groupDefaults(client, form.getValues("sale_date"))

    setAutoDiscount(defaults.hasDiscount)
    form.setValue("discount", 0)
    form.setValue("shipping_cost", defaults.shippingCost)
    if (defaults.dueDate) form.setValue("due_date", defaults.dueDate)
  }

  function handleSelectClient(client: ClientOption) {
    form.setValue("client_id", client.id)
    // El saldo sumado era del cliente anterior.
    form.setValue("previous_balance", 0)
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

  function handleBalanceSaved(amount: number, note: string) {
    setClients((list) =>
      list.map((c) =>
        c.id === clientId ? { ...c, previous_balance: amount, previous_balance_note: note || null } : c,
      ),
    )
    // Quien lo registra desde el pedido quiere sumarlo a ese pedido.
    form.setValue("previous_balance", amount)
  }

  async function onSubmit(values: SaleFormData) {
    setSubmitting(true);
    const restoreCart = cartBusinessId ? takeCart(cartBusinessId) : undefined;
    const result = await createSaleAction({ ...values, discount: effectiveDiscount });

    if (result && 'error' in result) {
      restoreCart?.();
      toast.error(result.error);
      setSubmitting(false);
      return;
    }

    toast.success(onlyPreviousBalance ? "Cobro guardado" : "Venta registrada");
    trackEvent("sale_created", { sale_type: values.sale_type });
  }

  return (
    <>
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-6"
        id="sale-form"
      >
        <FormField
          control={form.control}
          name="client_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cliente *</FormLabel>
              {onlyPreviousBalance ? (
                <p className="font-medium">{selectedClient?.name}</p>
              ) : (
                <ClientCombobox
                  clients={clients}
                  value={field.value}
                  onSelect={handleSelectClient}
                />
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        {selectedClient && !onlyPreviousBalance && (
          <div
            id="sale-previous-balance"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border)] p-4 text-sm"
          >
            {selectedClient.previous_balance > 0 ? (
              <>
                <label className="flex items-center gap-3">
                  <Switch
                    id="add-previous-balance"
                    checked={previousBalance > 0}
                    onCheckedChange={(checked) =>
                      form.setValue("previous_balance", checked ? selectedClient.previous_balance : 0)
                    }
                  />
                  <span>
                    Sumar su saldo anterior de{" "}
                    <strong>{formatCurrency(selectedClient.previous_balance, currency)}</strong>
                  </span>
                </label>
                <Button type="button" variant="outline" size="sm" onClick={() => setBalanceOpen(true)}>
                  Corregir
                </Button>
                {previousBalance > 0 && saleType === "cash" && (
                  <p className="w-full text-[var(--warning)]">
                    De contado, el saldo anterior también queda pagado hoy. Para dividirlo en cuotas, elige Crédito.
                  </p>
                )}
              </>
            ) : (
              <>
                <span className="text-muted-foreground">¿Te debe algo que no está en el sistema?</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  id="register-previous-balance"
                  onClick={() => setBalanceOpen(true)}
                >
                  Registrar saldo anterior
                </Button>
              </>
            )}
          </div>
        )}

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
                    const { dueDate } = groupDefaults(selectedClient, form.getValues("sale_date"))
                    if (dueDate) form.setValue("due_date", dueDate)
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

        {!onlyPreviousBalance && <div className="flex flex-col gap-3">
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
              append({ description: "", quantity: 1, unit_price: 0 })
            }
          >
            <Plus className="size-4" />
            Agregar línea
          </Button>
        </div>}

        <div className="ml-auto flex w-full max-w-xs flex-col gap-2 rounded-[var(--radius-md)] border border-[var(--border)] p-4 text-sm">
          {!onlyPreviousBalance && <><div className="flex items-center justify-between">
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
          </>}
          {previousBalance > 0 && (
            <div className="flex items-center justify-between" id="sale-previous-balance-row">
              <span className="text-muted-foreground">Saldo anterior</span>
              <span>{formatCurrency(previousBalance, currency)}</span>
            </div>
          )}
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

        <Button
          type="submit"
          id="sale-form-submit"
          disabled={submitting}
          className="self-start"
        >
          {submitting ? "Registrando..." : onlyPreviousBalance ? "Guardar cobro" : "Registrar venta"}
        </Button>
      </form>
    </Form>
    {selectedClient && (
      <PreviousBalanceDialog
        key={selectedClient.id}
        client={selectedClient}
        pending={selectedClient.previous_balance}
        note={selectedClient.previous_balance_note}
        open={balanceOpen}
        onOpenChange={setBalanceOpen}
        onSaved={handleBalanceSaved}
      />
    )}
    </>
  );
}
