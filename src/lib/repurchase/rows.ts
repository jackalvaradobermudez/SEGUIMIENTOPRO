import type { RepurchaseRow } from '@/components/repurchases/repurchase-list'
import { formatCartLines } from '@/lib/catalog-cart'
import { nearestCollectionDay, shiftISO } from '@/lib/reminders/collection-days'
import { consentUrl, productConsentRequestMessage } from '@/lib/reminders/consent'
import { WEEK_DAYS } from '@/lib/reminders/plan'
import { buildWhatsAppUrl, formatCurrency, formatDate, formatDateShort } from '@/lib/utils'
import type { DueRepurchase } from './load'
import { repurchaseMessage, type RepurchaseItem } from './plan'

export function runsOutText(item: Pick<RepurchaseItem, 'runsOut'>, today: string): string {
  if (item.runsOut === today) return 'se acaba hoy'
  return `${item.runsOut < today ? 'se acabó' : 'se acaba'} hacia el ${formatDateShort(item.runsOut)}`
}

function basisText({ basis, days }: RepurchaseItem): string {
  const unit = days === 1 ? 'día' : 'días'
  if (basis === 'client') return `Le dura unos ${days} ${unit}, según sus compras`
  return basis === 'product' ? `Dura ${days} ${unit}, según tu producto` : `Dura unos ${days} ${unit}, estimado`
}

export function toRepurchaseRow(
  { client, items, consent, block, overdue }: DueRepurchase,
  context: { businessName: string; currency: string; today: string },
): RepurchaseRow {
  const base = {
    clientId: client.id,
    clientName: client.name,
    items: items.map((i) => ({
      key: i.key,
      productId: i.productId,
      name: i.name,
      timing: `Lo compró el ${formatDate(i.lastDate)} · ${runsOutText(i, context.today)}`,
      basis: basisText(i),
      stock: i.stock,
    })),
    overdue: overdue > 0 ? formatCurrency(overdue, context.currency) : null,
    saleUrl: `/dashboard/sales/new?client_id=${client.id}&items=${formatCartLines(items.map((i) => ({ productId: i.productId, quantity: 1 })))}&from=recompra`,
  }

  const phone = client.phone?.trim()
  if (!phone) return { ...base, status: 'waiting', note: 'Este cliente no tiene teléfono guardado.' }
  if (consent === false) return { ...base, status: 'waiting', note: 'No autorizó avisos de productos por WhatsApp.' }
  if (block) {
    return {
      ...base,
      status: 'waiting',
      note:
        block.reason === 'other_channel'
          ? `Lo contactaste por otro medio el ${formatDate(block.date)}. Por WhatsApp puedes desde el ${formatDate(nearestCollectionDay(shiftISO(block.date, WEEK_DAYS), 1))}.`
          : 'Ya lo contactaste hoy. La ley permite un contacto al día.',
    }
  }
  if (consent === null) {
    return {
      ...base,
      status: 'ask',
      url: buildWhatsAppUrl(phone, productConsentRequestMessage(client.name, context.businessName, client.consent_token)),
    }
  }
  const message = repurchaseMessage({
    clientName: client.name,
    businessName: context.businessName,
    items,
    optOutUrl: consentUrl(client.consent_token),
  })
  return { ...base, status: 'ready', message, url: buildWhatsAppUrl(phone, message) }
}
