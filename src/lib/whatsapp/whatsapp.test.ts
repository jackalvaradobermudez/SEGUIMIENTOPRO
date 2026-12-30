import { createHmac } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { verifySignature } from './cloud-api'
import { isStopText } from './handle-event'
import { REMINDER_TEMPLATES, buildReminderTemplate } from './templates'

const item = {
  key: 'k', stage: 'due' as const, saleId: 's1', saleNumber: 7, installmentNumber: null, installmentCount: null,
  dueDate: '2027-02-10', balance: 50000,
}
const base = { clientName: 'Ana\n Ruiz', businessName: 'Rosa', contactPhone: '300 123 4567', currency: 'COP', today: '2027-02-10' }

describe('buildReminderTemplate', () => {
  it('picks the template by the oldest due date', () => {
    const name = (dueDate: string) => buildReminderTemplate({ ...base, items: [{ ...item, dueDate }] }).name
    expect(name('2027-02-13')).toBe('recordatorio_pago_proximo')
    expect(name('2027-02-10')).toBe('recordatorio_pago_hoy')
    expect(name('2027-02-07')).toBe('recordatorio_pago_vencido')
  })

  it('does not call overdue what is not due yet', () => {
    const { params } = buildReminderTemplate({
      ...base,
      items: [{ ...item, saleNumber: 6, dueDate: '2027-02-01', installmentNumber: 2, installmentCount: 3, balance: 20000 }, item],
    })
    expect(params[1]).toMatch(/20\.000/)
    expect(params[4]).toMatch(/^compra #6, cuota 2 de 3; además, compra #7 por .*50\.000, que vence hoy$/)
  })

  it('fills every placeholder and sends no line breaks', () => {
    const { name, params } = buildReminderTemplate({ ...base, items: [item] })
    expect(new Set(REMINDER_TEMPLATES[name].match(/\{\{\d\}\}/g)).size).toBe(params.length)
    expect(params[0]).toBe('Ana Ruiz')
  })
})

describe('isStopText', () => {
  it.each(['STOP', 'Baja', 'no más mensajes', 'No quiero recibir avisos', 'no me escriban más', 'dejen de escribir'])('stops: %s', (text) =>
    expect(isStopText(text)).toBe(true))
  it.each(['Ya pagué', 'No tengo plata hoy', 'no puedo cancelar hoy', '¿Cuánto debo?', 'No me llegó el mensaje con la cuenta', 'Mañana te cancelo'])('keeps: %s', (text) =>
    expect(isStopText(text)).toBe(false))
})

describe('verifySignature', () => {
  afterEach(() => vi.unstubAllEnvs())
  it('accepts only the body signed with the app secret', () => {
    vi.stubEnv('WHATSAPP_APP_SECRET', 'clave')
    const signature = `sha256=${createHmac('sha256', 'clave').update('{"a":1}').digest('hex')}`
    expect(verifySignature('{"a":1}', signature)).toBe(true)
    expect(verifySignature('{"a":2}', signature)).toBe(false)
    expect(verifySignature('{"a":1}', null)).toBe(false)
    vi.stubEnv('WHATSAPP_APP_SECRET', '')
    expect(verifySignature('{"a":1}', signature)).toBe(false)
  })
})
