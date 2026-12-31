'use client'

import { useState } from 'react'
import { Search, UserPlus } from 'lucide-react'
import { isPhone, matchesClient, type ClientOption } from '@/components/forms/client-combobox'
import { NewClientFields } from '@/components/forms/new-client-fields'
import type { ProductOption } from '@/components/forms/sale-item-row'
import { ProductPhoto } from '@/components/products/product-photo'
import type { LastPurchase } from '@/lib/sale-bag'
import { longDate } from '@/lib/sale-receipt'
import { formatCurrency } from '@/lib/utils'
import { Initials, SheetBody } from './parts'

const RECENT = 8
const MAX_LISTED = 60

/** Quién compra: las recientes a un toque y, al elegir, lo que llevó la última vez. */
export function ClientStrip({
  clients,
  selected,
  last,
  repeat,
  currency,
  onSelect,
  onSearch,
  onCreate,
  onRepeat,
}: {
  clients: ClientOption[]
  selected?: ClientOption
  last?: LastPurchase
  /** Productos de su última compra que todavía no están en la bolsa. */
  repeat: ProductOption[]
  currency: string
  onSelect: (client: ClientOption) => void
  onSearch: () => void
  onCreate: () => void
  onRepeat: () => void
}) {
  if (selected) {
    return (
      <section aria-label="Cliente" className="flex flex-col gap-2 md:max-w-xl">
        <button type="button" onClick={onSearch} className="flex min-h-14 w-full items-center gap-3 text-left" id="sale-client">
          <Initials name={selected.name} className="size-11 text-sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[17px] font-semibold">{selected.name}</span>
            <span className="block text-sm text-[var(--text-secondary)]">
              {last ? `Última compra: ${longDate(last.date)}` : 'Aún no te ha comprado'}
              {selected.discount_percent > 0 && ` · ${selected.discount_percent} % de descuento`}
            </span>
          </span>
          <span className="text-[15px] font-semibold text-primary">Cambiar</span>
        </button>
        {repeat.length > 0 && (
          <button
            type="button"
            onClick={onRepeat}
            id="repeat-purchase"
            className="flex w-full items-center gap-3 rounded-2xl bg-[var(--brand-soft)] p-3 text-left"
          >
            <span className="flex shrink-0">
              {repeat.slice(0, 3).map((product) => (
                <ProductPhoto
                  key={product.id}
                  src={product.image_url}
                  className="-ml-3 h-13 w-11 rounded-[14px] border-2 border-[var(--brand-soft)] bg-[var(--surface-3)] object-cover first:ml-0"
                />
              ))}
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-[var(--brand-600)]">Repetir su última compra</span>
              <span className="block text-sm text-[var(--text-secondary)]">
                {repeat.length === 1 ? '1 producto' : `${repeat.length} productos`},{' '}
                {formatCurrency(repeat.reduce((sum, p) => sum + Number(p.default_price), 0), currency)}
              </span>
            </span>
          </button>
        )}
      </section>
    )
  }

  const action = 'w-[4.5rem] shrink-0 text-center text-[13px] font-medium'
  const icon = 'mx-auto mb-1.5 flex size-14 items-center justify-center rounded-full bg-slate-100 text-primary'
  return (
    <section aria-label="Cliente">
      <h2 className="text-lg font-bold">¿Para quién es?</h2>
      <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pt-3 [scrollbar-width:none] md:mx-0 md:px-0" id="sale-clients">
        <button type="button" className={action} onClick={onSearch}>
          <span className={icon}>
            <Search className="size-5" />
          </span>
          Buscar
        </button>
        <button type="button" className={action} onClick={onCreate}>
          <span className={icon}>
            <UserPlus className="size-5" />
          </span>
          Crear
        </button>
        {clients.slice(0, RECENT).map((client) => (
          <button key={client.id} type="button" className={action} onClick={() => onSelect(client)} aria-label={client.name}>
            <Initials name={client.name} className="mx-auto mb-1.5" />
            <span className="block truncate">{client.name.trim().split(/\s+/)[0]}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

/** Buscar o crear sin salir de la venta. */
export function ClientSheet({
  clients,
  startCreating,
  onSelect,
  onCreated,
}: {
  clients: ClientOption[]
  startCreating: boolean
  onSelect: (client: ClientOption) => void
  onCreated: (client: ClientOption) => void
}) {
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(startCreating)
  const typed = search.trim()
  const found = typed ? clients.filter((client) => matchesClient(client, typed)) : clients

  if (creating) {
    return (
      <SheetBody title="¿Para quién es?">
        <div className="-mx-4">
          <NewClientFields
            clients={clients}
            initialName={isPhone(typed) ? '' : typed}
            initialPhone={isPhone(typed) ? typed : ''}
            onBack={() => setCreating(false)}
            onChooseExisting={onSelect}
            onCreated={onCreated}
          />
        </div>
      </SheetBody>
    )
  }

  const row = 'flex min-h-16 w-full items-center gap-3 border-b border-[var(--border)] text-left'
  return (
    <SheetBody title="¿Para quién es?">
      <input
        type="text"
        autoComplete="off"
        aria-label="Nombre o celular"
        placeholder="Nombre o celular"
        id="sale-client-search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="h-13 w-full text-base!"
      />
      {/* Crear va primero: así no queda al final de una lista larga. */}
      <button type="button" className={row} onClick={() => setCreating(true)} id="sale-create-client">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-primary">
          <UserPlus className="size-5" />
        </span>
        <span className="truncate text-base font-semibold text-primary">{typed ? `Crear «${typed}»` : 'Crear cliente nuevo'}</span>
      </button>
      {found.slice(0, MAX_LISTED).map((client) => (
        <button key={client.id} type="button" className={row} onClick={() => onSelect(client)}>
          <Initials name={client.name} className="size-11 text-sm" />
          <span className="min-w-0">
            <span className="block truncate text-base font-medium">{client.name}</span>
            <span className="block text-sm text-[var(--text-secondary)]">{client.phone || 'Sin celular'}</span>
          </span>
        </button>
      ))}
      {found.length > MAX_LISTED && <p className="pt-3 text-sm text-[var(--text-secondary)]">Escribe el nombre para ver los demás.</p>}
    </SheetBody>
  )
}
