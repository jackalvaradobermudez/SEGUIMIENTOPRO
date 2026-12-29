'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { setQuoteStatusAction } from '@/app/dashboard/quotes/actions'
import { Button } from '@/components/ui/button'

export function QuoteStatusButton({
  quoteId,
  status,
  label,
  done,
}: {
  quoteId: string
  status: 'draft' | 'sent' | 'rejected'
  label: string
  done: string
}) {
  const [saving, startSaving] = useTransition()

  function handleClick() {
    startSaving(async () => {
      const result = await setQuoteStatusAction(quoteId, status)
      if (result.error) toast.error(result.error)
      else toast.success(done)
    })
  }

  return (
    <Button variant="ghost" className="h-11 w-full" onClick={handleClick} disabled={saving} id={`quote-mark-${status}`}>
      {label}
    </Button>
  )
}
