'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useWatch, type Control, type FieldValues } from 'react-hook-form'
import { toast } from 'sonner'
import { Skeleton } from '@/components/ui/skeleton'
import { parseDrafts, pickDraft, type Draft, type DraftValues } from '@/lib/form-draft'

function readDrafts(key: string) {
  try {
    return parseDrafts(localStorage.getItem(key) ?? '', Date.now())
  } catch {
    return []
  }
}

function writeDrafts(key: string, drafts: Draft[]) {
  try {
    if (drafts.length > 0) localStorage.setItem(key, JSON.stringify(drafts))
    else localStorage.removeItem(key)
  } catch {
    // Sin espacio o en modo privado: el formulario sigue funcionando, solo que no se conserva.
  }
}

const saveDraft = (key: string, draft: Omit<Draft, 'savedAt'>) =>
  writeDrafts(key, [{ ...draft, savedAt: Date.now() }, ...readDrafts(key).filter((d) => d.id !== draft.id)])

/** Quita el borrador y devuelve cómo recuperarlo, por si no se pudo guardar. */
function takeDraft(key: string, id: string) {
  const drafts = readDrafts(key)
  const taken = drafts.find((d) => d.id === id) ?? null
  writeDrafts(key, drafts.filter((d) => d.id !== id))
  return { taken, restore: () => taken && saveDraft(key, taken) }
}

export type DraftSession<V extends DraftValues> = {
  draft: Draft<V> | null
  save: (draft: Omit<Draft<V>, 'id' | 'savedAt'>) => void
  /** Se llama al guardar; devuelve cómo recuperarlo si falla. */
  take: () => () => void
}

const noSubscription = () => () => {}

/** Retoma lo que quedó sin terminar y ofrece empezar de cero. Sin `storageKey` no guarda nada. */
export function DraftBoundary<V extends DraftValues>(props: {
  storageKey: string | null
  /** «la venta», «el pedido»… para el aviso. */
  label: string
  clientId?: string
  children: (session: DraftSession<V>) => ReactNode
}) {
  // El borrador solo existe en el navegador: el servidor muestra el espacio mientras tanto.
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false)
  if (!props.storageKey) return props.children({ draft: null, save: () => {}, take: () => () => {} })
  if (!inBrowser) return <Skeleton className="h-96 w-full" />
  return <StoredDraft {...props} storageKey={props.storageKey} />
}

function StoredDraft<V extends DraftValues>({
  storageKey,
  label,
  clientId,
  children,
}: {
  storageKey: string
  label: string
  clientId?: string
  children: (session: DraftSession<V>) => ReactNode
}) {
  const [{ id, draft }, setCurrent] = useState(() => {
    const found = pickDraft(readDrafts(storageKey) as Draft<V>[], clientId)
    return { id: found?.id ?? crypto.randomUUID(), draft: found }
  })

  function startOver() {
    const { taken, restore } = takeDraft(storageKey, id)
    setCurrent({ id: crypto.randomUUID(), draft: null })
    toast('Empezaste de cero', {
      action: {
        label: 'Deshacer',
        onClick: () => {
          restore()
          setCurrent({ id, draft: (taken as Draft<V> | null) ?? draft })
        },
      },
    })
  }

  return (
    <>
      {draft && (
        <p className="mb-6 rounded-xl bg-slate-100 p-3 text-sm" id="draft-notice" role="status">
          Retomaste {label} que tenías sin terminar.{' '}
          <button type="button" className="text-primary" onClick={startOver}>
            Empezar de cero
          </button>
        </p>
      )}
      <div key={id}>
        {children({
          draft,
          save: (next) => saveDraft(storageKey, { ...next, id }),
          take: () => takeDraft(storageKey, id).restore,
        })}
      </div>
    </>
  )
}

export function RemovedNotice({ count }: { count: number }) {
  if (count === 0) return null
  return (
    <p className="rounded-xl bg-[var(--warning-soft)] p-3 text-sm" role="status">
      {count === 1 ? 'Quitamos 1 producto que ya no está' : `Quitamos ${count} productos que ya no están`} entre tus productos activos.
    </p>
  )
}

/** Guarda el formulario en cada cambio. Va aparte para no volver a dibujarlo todo al escribir. */
export function DraftSaver<V extends DraftValues & FieldValues>({
  control,
  session,
  today,
  autoDiscount,
  cart,
  attempt,
}: {
  control: Control<V>
  session: DraftSession<V>
} & Pick<Draft<V>, 'today' | 'autoDiscount' | 'cart' | 'attempt'>) {
  const values = useWatch({ control }) as V
  const current = JSON.stringify([values, autoDiscount, attempt])
  // Abrir el formulario sin tocar nada no deja un borrador; traer productos del catálogo, sí.
  const saved = useRef(cart ? '' : current)

  useEffect(() => {
    if (saved.current === current) return
    saved.current = current
    session.save({ values, today, autoDiscount, cart, attempt })
  })

  return null
}
