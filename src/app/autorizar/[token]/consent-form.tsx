'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { CHANNEL_LABEL } from '@/lib/reminders/consent'
import type { Channel } from '@/lib/reminders/plan'
import { saveConsentAction } from './actions'

function Option({ name, value, title, detail, checked }: { name: string; value: string; title: string; detail: string; checked: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 p-4 has-checked:border-[var(--brand-600)] has-checked:bg-blue-50">
      <input type="checkbox" name={name} value={value} defaultChecked={checked} className="size-5 accent-[var(--brand-600)]" />
      <span>
        <span className="block font-semibold text-slate-900">{title}</span>
        <span className="text-sm text-slate-500">{detail}</span>
      </span>
    </label>
  )
}

export function ConsentForm({
  token,
  channels,
  products,
  paymentsText,
  productsText,
}: {
  token: string
  channels: { channel: Channel; contact: string; granted: boolean | null }[]
  products: { contact: string; granted: boolean | null } | null
  paymentsText: string
  productsText: string
}) {
  const [state, action, pending] = useActionState(saveConsentAction.bind(null, token), {})

  return (
    // La clave vuelve a montar las casillas con lo guardado: React limpia el formulario al terminar.
    <form
      key={[...channels, products].map((c) => c?.granted).join()}
      action={action}
      className="mt-6 flex flex-col gap-6"
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-bold text-slate-900">Recordatorios de tus pagos</legend>
        <p className="text-sm leading-relaxed text-slate-600">{paymentsText}</p>
        {channels.map((c) => (
          <Option key={c.channel} name="channel" value={c.channel} title={CHANNEL_LABEL[c.channel]} detail={c.contact} checked={c.granted === true} />
        ))}
      </fieldset>
      {products && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-lg font-bold text-slate-900">Avisos de tus productos</legend>
          <p className="text-sm leading-relaxed text-slate-600">{productsText}</p>
          <Option name="products" value="whatsapp" title={CHANNEL_LABEL.whatsapp} detail={products.contact} checked={products.granted === true} />
        </fieldset>
      )}
      <Button type="submit" className="h-12 w-full text-base" disabled={pending}>
        {pending ? 'Guardando…' : 'Guardar mi decisión'}
      </Button>
      <p role="status" className={`min-h-6 text-center text-sm font-medium ${state.error ? 'text-red-700' : 'text-green-700'}`}>
        {!pending && (state.error ?? (state.saved ? 'Listo, tu decisión quedó guardada.' : ''))}
      </p>
    </form>
  )
}
