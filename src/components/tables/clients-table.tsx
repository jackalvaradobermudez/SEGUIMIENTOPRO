'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Users } from 'lucide-react'
import { FilterChips } from '@/components/products/filter-chips'
import { Initials, Row, RowList, SearchField } from '@/components/ui/kit'
import { formatCurrency, formatDateNear } from '@/lib/utils'

export type ClientRow = {
  id: string
  name: string
  phone: string | null
  email: string | null
  company: string | null
  groupName: string | null
  pendingBalance: number
  lastSaleDate: string | null
}

type BalanceFilter = 'all' | 'with_balance' | 'no_balance'
type Sort = 'name' | 'balance' | 'recent' | 'oldest'

const PAGE = 50

const SORTS: Record<Sort, { label: string; compare: (a: ClientRow, b: ClientRow) => number }> = {
  name: { label: 'Por nombre', compare: () => 0 },
  balance: { label: 'Quien más debe', compare: (a, b) => b.pendingBalance - a.pendingBalance },
  recent: { label: 'Compra más reciente', compare: (a, b) => (b.lastSaleDate ?? '').localeCompare(a.lastSaleDate ?? '') },
  oldest: { label: 'Hace más que no compra', compare: (a, b) => (a.lastSaleDate ?? '').localeCompare(b.lastSaleDate ?? '') },
}

export function ClientsTable({ clients, currency }: { clients: ClientRow[]; currency: string }) {
  const [search, setSearch] = useState('')
  const [company, setCompany] = useState('')
  const [balance, setBalance] = useState<BalanceFilter>('all')
  const [sort, setSort] = useState<Sort>('name')
  const [visible, setVisible] = useState(PAGE)

  const companies = useMemo(() => [...new Set(clients.map((c) => c.company).filter((c): c is string => !!c))].sort(), [clients])
  const owing = clients.filter((c) => c.pendingBalance > 0).length

  const found = useMemo(() => {
    const term = search.trim().toLowerCase()
    return clients
      .filter(
        (c) =>
          (!term || `${c.name} ${c.phone ?? ''} ${c.email ?? ''} ${c.company ?? ''}`.toLowerCase().includes(term)) &&
          (!company || c.company === company) &&
          (balance === 'all' || c.pendingBalance > 0 === (balance === 'with_balance')),
      )
      .sort(SORTS[sort].compare)
  }, [clients, search, company, balance, sort])

  if (clients.length === 0) {
    return (
      <div className="empty-placeholder">
        <Users size={32} color="var(--text-subtle)" />
        <p>Aún no tienes clientes registrados.</p>
        <Link href="/dashboard/clients/new" id="clients-empty-cta" className="placeholder-cta">
          Agregar mi primer cliente
        </Link>
      </div>
    )
  }

  const select = 'h-11 min-w-0 flex-1 bg-white! py-0! sm:flex-none'

  return (
    <div className="flex flex-col gap-4">
      <SearchField id="clients-search" label="Buscar clientes" placeholder="Busca por nombre o celular" value={search} onChange={setSearch} />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterChips
          label="Saldo"
          options={[
            { value: 'all', label: 'Todos', count: clients.length },
            { value: 'with_balance', label: 'Te deben', count: owing },
            { value: 'no_balance', label: 'Al día', count: clients.length - owing },
          ]}
          value={balance}
          onChange={setBalance}
        />
        <div className="flex gap-2">
          {companies.length > 1 && (
            <select aria-label="Empresa" value={company} onChange={(e) => setCompany(e.target.value)} className={select}>
              <option value="">Todas las empresas</option>
              {companies.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          )}
          <select aria-label="Ordenar" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={select}>
            {Object.entries(SORTS).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {found.length === 0 ? (
        <p className="py-6 text-center text-[var(--text-secondary)]">Ningún cliente coincide. Prueba con otra palabra.</p>
      ) : (
        <RowList id="clients-list">
          {found.slice(0, visible).map((client) => (
            <Row
              key={client.id}
              href={`/dashboard/clients/${client.id}`}
              lead={<Initials name={client.name} className="size-11 text-sm" />}
              title={client.name}
              detail={
                <>
                  <span className="block">{[client.phone || 'Sin celular', client.groupName].filter(Boolean).join(' · ')}</span>
                  <span className="block">{client.lastSaleDate ? `Compró el ${formatDateNear(client.lastSaleDate)}` : 'Aún no te ha comprado'}</span>
                </>
              }
              amount={client.pendingBalance > 0 ? formatCurrency(client.pendingBalance, currency) : undefined}
              amountTone="warning"
              note={client.pendingBalance > 0 ? 'Te debe' : client.lastSaleDate ? 'Al día' : undefined}
            />
          ))}
        </RowList>
      )}
      {found.length > visible && (
        <button type="button" onClick={() => setVisible(visible + PAGE)} className="quick-link cursor-pointer self-center">
          Ver más ({found.length - visible})
        </button>
      )}
    </div>
  )
}
