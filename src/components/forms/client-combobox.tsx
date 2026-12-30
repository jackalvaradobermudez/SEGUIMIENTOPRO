'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, ChevronsUpDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export type ClientOption = {
  id: string
  name: string
  phone: string | null
  discount_percent: number
  credit_days: number
  shipping_cost: number
  /** Lo que debe de antes de usar el sistema y no está en ninguna venta. */
  previous_balance: number
  previous_balance_note: string | null
}

export function ClientCombobox({
  clients,
  value,
  onSelect,
}: {
  clients: ClientOption[]
  value: string
  onSelect: (client: ClientOption) => void
}) {
  const [open, setOpen] = useState(false)
  const selected = clients.find((c) => c.id === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            role="combobox"
            className="w-full justify-between font-normal sm:w-80"
          />
        }
      >
        <span className="truncate">
          {selected
            ? `${selected.name}${selected.phone ? ` · ${selected.phone}` : ''}`
            : 'Selecciona un cliente...'}
        </span>
        <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0">
        <Command>
          <CommandInput placeholder="Buscar cliente..." />
          <CommandList>
            <CommandEmpty>
              <div className="flex flex-col items-center gap-2 py-2">
                <span>No se encontró el cliente.</span>
                <Link
                  href="/dashboard/clients/new"
                  target="_blank"
                  id="sale-form-new-client-link"
                  className="text-primary underline"
                >
                  Crear cliente nuevo
                </Link>
              </div>
            </CommandEmpty>
            <CommandGroup>
              {clients.map((client) => (
                <CommandItem
                  key={client.id}
                  value={`${client.name} ${client.phone ?? ''}`}
                  onSelect={() => {
                    onSelect(client)
                    setOpen(false)
                  }}
                >
                  <Check className={cn('mr-2 size-4', value === client.id ? 'opacity-100' : 'opacity-0')} />
                  {client.name}
                  {client.phone && <span className="ml-2 text-muted-foreground">{client.phone}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
