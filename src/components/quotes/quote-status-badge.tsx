import { QUOTE_STATUS_BADGE_CLASS, QUOTE_STATUS_LABEL, type QuoteStatus } from '@/lib/quotes'

export function QuoteStatusBadge({ status }: { status: QuoteStatus }) {
  return (
    <span className={`${QUOTE_STATUS_BADGE_CLASS[status]} rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap`}>
      {QUOTE_STATUS_LABEL[status]}
    </span>
  )
}
