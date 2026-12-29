'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { CHANNEL_LABEL } from '@/lib/reminders/consent'
import type { Channel } from '@/lib/reminders/plan'
import { saveConsentAction } from './actions'

export function ConsentForm({
  token,
  channels,
}: {
  token: string
  channels: { channel: Channel; contact: string; granted: boolean | null }[]
}) {
  const [state, action, pending] = useActionState(saveConsentAction.bind(null, token), {})

  return (
    // La clave vuelve a montar las casillas con lo guardado: React limpia el formulario al terminar.
    <form key={channels.map((c) => c.granted).join()} action={action} className="mt-6 flex flex-col gap-4">
      {channels.map((c) => (
        <label
          key={c.channel}
          className="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 p-4 has-checked:border-[var(--brand-600)] has-checked:bg-blue-50"
        >
          <input type="checkbox" name="channel" value={c.channel} defaultChecked={c.granted === true} className="size-5 accent-[var(--brand-600)]" />
          <span>
            <span className="block font-semibold text-slate-900">{CHANNEL_LABEL[c.channel]}</span>
            <span className="text-sm text-slate-500">{c.contact}</span>
          </span>
        </label>
      ))}
      <Button type="submit" className="h-12 w-full text-base" disabled={pending}>
        {pending ? 'Guardando…' : 'Guardar mi decisión'}
      </Button>
      <p role="status" className={`min-h-6 text-center text-sm font-medium ${state.error ? 'text-red-700' : 'text-green-700'}`}>
        {!pending && (state.error ?? (state.saved ? 'Listo, tu decisión quedó guardada.' : ''))}
      </p>
    </form>
  )
}
