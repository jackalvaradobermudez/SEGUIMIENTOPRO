'use client'

import { useState, useTransition } from 'react'
import { acceptInviteAction } from '@/app/dashboard/unit/actions'
import { Button, buttonVariants } from '@/components/ui/button'
import Link from 'next/link'

export function AcceptInvite({ token, consentText }: { token: string; consentText: string }) {
  const [error, setError] = useState('')
  const [saving, startSaving] = useTransition()

  function handleAccept() {
    startSaving(async () => {
      const result = await acceptInviteAction(token, consentText)
      // Si acepta, la acción la lleva a su perfil.
      if (result?.error) setError(result.error)
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <Button type="button" className="h-12 w-full text-base" onClick={handleAccept} disabled={saving} id="accept-invite">
        {saving ? 'Guardando…' : 'Sí, compartir mi actividad'}
      </Button>
      <Link href="/dashboard" className={buttonVariants({ variant: 'outline', className: 'h-12 w-full text-base' })}>
        No compartir
      </Link>
      <p role="status" className="min-h-5 text-center text-sm font-medium text-red-700">{error}</p>
    </div>
  )
}
