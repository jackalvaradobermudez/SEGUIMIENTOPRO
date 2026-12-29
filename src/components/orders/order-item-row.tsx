'use client'

import { useState } from 'react'
import type { Control } from 'react-hook-form'
import { ChevronsUpDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { OrderProduct } from '@/lib/supabase/get-order'
import type { OrderFormData } from '@/lib/validations/order'
import { formatCurrency } from '@/lib/utils'

const NUMBERS = [
  { name: 'quantity', label: 'Cantidad', min: 0.01 },
  { name: 'unit_price', label: 'Precio a clientes', min: 0 },
  { name: 'unit_points', label: 'Puntos c/u', min: 0 },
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
                <PopoverContent className="w-72 p-0">
                  <Command>
                    <CommandInput placeholder="Buscar producto..." />
                    <CommandList>
                      <CommandEmpty>No está en tus productos. Créalo primero.</CommandEmpty>
                      <CommandGroup>
                        {products.map((product) => (
                          <CommandItem
                            key={product.id}
                            value={`${product.name} ${product.id}`}
                            onSelect={() => {
                              onSelectProduct(index, product)
                              setOpen(false)
                            }}
                          >
                            {product.name} · {formatCurrency(product.default_price, currency)}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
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
        {NUMBERS.map(({ name, label, min }) => (
          <FormField
            key={name}
            control={control}
            name={`items.${index}.${name}`}
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel className="text-xs text-muted-foreground">{label}</FormLabel>
                <FormControl>
                  <Input type="number" min={min} step="0.01" {...field} value={field.value ?? ''} />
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
