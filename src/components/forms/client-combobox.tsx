'use client'

import { useState } from 'react'
import { ChevronsUpDown, UserPlus } from 'lucide-react'
import { NewClientFields } from '@/components/forms/new-client-fields'
import { Button } from '@/components/ui/button'
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { phone as phoneDigits, text } from '@/lib/import-duplicates'

export type ClientOption = {
  id: string
  name: string
  phone: string | null
  discount_percent: number
  credit_days: number
  shipping_cost: number
}

type ListedClient = Pick<ClientOption, 'id' | 'name' | 'phone'>

/** Suma a la lista los clientes creados sin salir del formulario. */
export function useNewClients<Client extends ListedClient>(clients: Client[]) {
  const [created, setCreated] = useState<ClientOption[]>([])
  const pending = created.filter((client) => !clients.some((c) => c.id === client.id))
  const all: (Client | ClientOption)[] = pending.length > 0 ? [...pending, ...clients] : clients
  return [all, (client: ClientOption) => setCreated((list) => [client, ...list])] as const
}

/** Todas las palabras, sin importar tildes ni el orden; o parte del celular. */
export function matchesClient(client: ListedClient, search: string) {
  const name = text(client.name)
  if (text(search).split(' ').every((word) => name.includes(word))) return true
  return isPhone(search) && (client.phone ?? '').replace(/\D/g, '').includes(phoneDigits(search))
}

export const isPhone = (search: string) => /^[+\d\s()-]*\d[+\d\s()-]*$/.test(search)

export function ClientCombobox<Client extends ListedClient>({
  clients,
  value,
  onSelect,
  onCreate,
}: {
  clients: Client[]
  value: string
  onSelect: (client: Client) => void
  onCreate: (client: ClientOption) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const selected = clients.find((c) => c.id === value)
  const typed = search.trim()
  const found = typed ? clients.filter((client) => matchesClient(client, typed)) : clients

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (next) {
      setSearch('')
      setCreating(false)
    }
  }

  function choose(client: Client) {
    onSelect(client)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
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
            : 'Elige o crea un cliente...'}
        </span>
        <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        {creating ? (
          <NewClientFields
            clients={clients}
            initialName={isPhone(typed) ? '' : typed}
            initialPhone={isPhone(typed) ? typed : ''}
            onBack={() => setCreating(false)}
            onChooseExisting={choose}
            onCreated={(client) => {
              onCreate(client)
              setOpen(false)
            }}
          />
        ) : (
          <Command shouldFilter={false}>
            <CommandInput placeholder="Nombre o celular..." value={search} onValueChange={setSearch} />
            <CommandList>
              {found.length > 0 && (
                <CommandGroup>
                  {found.map((client) => (
                    <CommandItem
                      key={client.id}
                      value={client.id}
                      data-checked={value === client.id}
                      onSelect={() => choose(client)}
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate">{client.name}</span>
                        {client.phone && <span className="text-xs text-muted-foreground">{client.phone}</span>}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {/* Siempre a la vista, aunque la lista sea larga. */}
              <CommandGroup className="sticky bottom-0 border-t border-slate-200 bg-white">
                <CommandItem value="crear-cliente" onSelect={() => setCreating(true)}>
                  <UserPlus className="size-4" />
                  <span className="truncate font-medium">{typed ? `Crear «${typed}»` : 'Crear cliente nuevo'}</span>
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  )
}
