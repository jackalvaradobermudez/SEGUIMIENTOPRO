'use client'

import { useId, useState, type FormEvent } from 'react'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { createClientAction } from '@/app/dashboard/clients/actions'
import type { ClientOption } from '@/components/forms/client-combobox'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { findSameClient } from '@/lib/import-duplicates'

/** Lo mínimo para seguir vendiendo; el resto se completa después en la ficha del cliente. */
export function NewClientFields<Client extends Pick<ClientOption, 'id' | 'name' | 'phone'>>({
  clients,
  initialName,
  initialPhone,
  onBack,
  onChooseExisting,
  onCreated,
}: {
  clients: Client[]
  initialName: string
  initialPhone: string
  onBack: () => void
  onChooseExisting: (client: Client) => void
  onCreated: (client: ClientOption) => void
}) {
  const fieldId = useId()
  // El mismo id en cada reintento: si el primero sí alcanzó a guardarse, no se duplica.
  const [id] = useState(() => crypto.randomUUID())
  const [name, setName] = useState(initialName)
  const [phone, setPhone] = useState(initialPhone)
  const [saving, setSaving] = useState(false)
  const existing = findSameClient({ name, phone }, clients)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    // Está dentro del formulario de la venta: sin esto, crear el cliente también la registraría.
    event.stopPropagation()
    if (saving) return
    setSaving(true)

    const client = { name: name.trim(), phone: phone.trim() }
    const formData = new FormData()
    for (const key of ['email', 'address', 'company', 'id_number', 'birthday', 'notes', 'group_id']) formData.set(key, '')
    formData.set('name', client.name)
    formData.set('phone', client.phone)

    const result = await createClientAction(formData, { skipRedirect: true, id }).catch(() => ({
      error: 'No se pudo confirmar. Revisa tu conexión y toca «Crear y elegir» otra vez; no se duplicará.',
    }))
    setSaving(false)
    if ('error' in result) {
      toast.error(result.error)
      return
    }

    toast.success(`${client.name} ya está en tus clientes`, { position: 'top-center' })
    onCreated({ id: result.id, name: client.name, phone: client.phone || null, discount_percent: 0, credit_days: 0, shipping_cost: 0 })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-4" id="new-client-form">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Volver a la lista" onClick={onBack} disabled={saving}>
          <ArrowLeft className="size-4" />
        </Button>
        <p className="font-medium">Cliente nuevo</p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${fieldId}-name`}>Nombre</Label>
        <Input
          id={`${fieldId}-name`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoFocus={!initialName}
          autoComplete="off"
          autoCapitalize="words"
          required
          minLength={2}
          maxLength={100}
          readOnly={saving}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${fieldId}-phone`}>Celular (opcional)</Label>
        <Input
          id={`${fieldId}-phone`}
          type="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          autoFocus={Boolean(initialName)}
          autoComplete="off"
          placeholder="Ej: 3001234567"
          maxLength={20}
          readOnly={saving}
        />
      </div>
      {existing && !saving && (
        <div className="flex flex-col items-start gap-1 rounded-xl bg-[var(--warning-soft)] p-3" role="status">
          <p>
            Ya tienes a {existing.name}
            {existing.phone ? ` · ${existing.phone}` : ''}.
          </p>
          <button type="button" className="text-primary underline" onClick={() => onChooseExisting(existing)}>
            Elegir a {existing.name}
          </button>
        </div>
      )}
      <Button type="submit" id="new-client-submit" className="h-11" disabled={saving || name.trim().length < 2}>
        {saving ? 'Creando...' : 'Crear y elegir'}
      </Button>
    </form>
  )
}
