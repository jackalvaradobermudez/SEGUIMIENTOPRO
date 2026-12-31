'use client'

import { useState } from 'react'
import type { Control } from 'react-hook-form'
import { ChevronsUpDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PRODUCT_LIST_WIDTH, ProductSearchList } from '@/components/products/product-search-list'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { OrderProduct } from '@/lib/supabase/get-order'
import type { OrderFormData } from '@/lib/validations/order'

const NUMBERS = [
  { name: 'quantity', label: 'Cantidad', min: 1, step: 1 },
  { name: 'unit_price', label: 'Precio a clientes', min: 0, step: 0.01 },
  { name: 'unit_points', label: 'Puntos c/u', min: 0, step: 0.01 },
] as const

export function OrderItemRow({
  index,
  control,
  products,
  currency,
  onSelectProduct,
  onRemove,
  canRemove,
}: {
  index: number
  control: Control<OrderFormData>
  products: OrderProduct[]
  currency: string
  onSelectProduct: (index: number, product: OrderProduct) => void
  onRemove: () => void
  canRemove: boolean
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--border)] p-4">
      <div className="flex items-start gap-2">
        <FormField
          control={control}
          name={`items.${index}.product_id`}
          render={() => (
            <FormItem className="min-w-0 flex-1">
              <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={open}
                      aria-label={`Producto ${index + 1}`}
                      className="w-full justify-between font-normal"
                    />
                  }
                >
                  <FormField
                    control={control}
                    name={`items.${index}.description`}
                    render={({ field }) => <span className="truncate">{field.value || 'Selecciona un producto...'}</span>}
                  />
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                </PopoverTrigger>
                <PopoverContent align="start" className={PRODUCT_LIST_WIDTH}>
                  <ProductSearchList
                    products={products}
                    currency={currency}
                    emptyText="No está en tus productos. Créalo primero."
                    onSelect={(product) => {
                      onSelectProduct(index, product)
                      setOpen(false)
                    }}
                  />
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} disabled={!canRemove} aria-label="Eliminar producto">
          <X className="size-4" />
        </Button>
      </div>
      <div className="grid grid-cols-[4fr_6fr_4fr] items-start gap-2 sm:gap-3">
        {NUMBERS.map(({ name, label, min, step }) => (
          <FormField
            key={name}
            control={control}
            name={`items.${index}.${name}`}
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel className="text-xs text-muted-foreground">{label}</FormLabel>
                <FormControl>
                  <Input type="number" min={min} step={step} {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </div>
    </div>
  )
}
