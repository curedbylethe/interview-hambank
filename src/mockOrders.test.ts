import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMockOrders } from './mockOrders'

const payload = { totalRials: 50_000_000n, risk: 'balanced' } as const
const headers = { 'Idempotency-Key': 'first' }

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

it('reserves the key immediately and compares both inputs by value', async () => {
  const { submitOrder } = createMockOrders()
  const first = submitOrder(payload, { headers })
  const retry = submitOrder({ ...payload }, { headers: new Headers({ 'idempotency-key': 'first' }) })
  const other = submitOrder(payload, { headers: { 'Idempotency-Key': 'other' } })

  for (const change of [{ totalRials: 50_000_010n }, { risk: 'bold' }] as const) {
    await expect(submitOrder({ ...payload, ...change }, { headers })).rejects.toThrow(/different order/)
  }

  await vi.advanceTimersByTimeAsync(1500)
  expect(await retry).toEqual(await first)
  expect((await other).id).not.toBe((await first).id)
})

it('requires a nonblank key', async () => {
  const { submitOrder } = createMockOrders()
  await expect(submitOrder(payload, { headers: {} })).rejects.toThrow(/required/)
  await expect(submitOrder(payload, { headers: { 'Idempotency-Key': '  ' } })).rejects.toThrow(/required/)
})

it.each(['Success', 'Failed'] as const)('settles to %s and preserves the original snapshot', async (outcome) => {
  const { submitOrder, getOrder } = createMockOrders(outcome)
  const submitted = submitOrder(payload, { headers })
  await vi.advanceTimersByTimeAsync(1500)
  const pending = await submitted
  const poll = getOrder(pending.id)
  await vi.advanceTimersByTimeAsync(1500)
  expect(await poll).toEqual({ id: pending.id, status: outcome })
  expect(pending.status).toBe('Pending')

  const replay = submitOrder(payload, { headers })
  await vi.advanceTimersByTimeAsync(1500)
  expect(await replay).toEqual(await poll)
})

it('cancels only the aborted request and leaves an interrupted poll pending', async () => {
  const { submitOrder, getOrder } = createMockOrders()
  const controller = new AbortController()
  const first = submitOrder(payload, { headers, signal: controller.signal })
  const retry = submitOrder(payload, { headers })
  await vi.advanceTimersByTimeAsync(1499)
  controller.abort()
  await expect(first).rejects.toMatchObject({ name: 'AbortError' })
  await vi.advanceTimersByTimeAsync(1)
  const pending = await retry

  const polling = new AbortController()
  const poll = getOrder(pending.id, polling.signal)
  polling.abort()
  await expect(poll).rejects.toMatchObject({ name: 'AbortError' })
  expect(vi.getTimerCount()).toBe(0)
  const replay = submitOrder(payload, { headers })
  await vi.advanceTimersByTimeAsync(1500)
  expect(await replay).toEqual({ id: pending.id, status: 'Pending' })
})

it('does not reserve a key for an already aborted request', async () => {
  const { submitOrder } = createMockOrders()
  const aborted = submitOrder(payload, { headers, signal: AbortSignal.abort() })
  await expect(aborted).rejects.toMatchObject({ name: 'AbortError' })
  const next = submitOrder({ ...payload, risk: 'bold' }, { headers })
  await vi.advanceTimersByTimeAsync(1500)
  expect((await next).status).toBe('Pending')
})

it('retains the reservation even when the only caller aborts', async () => {
  const { submitOrder } = createMockOrders()
  const controller = new AbortController()
  const request = submitOrder(payload, { headers, signal: controller.signal })
  controller.abort()
  await expect(request).rejects.toMatchObject({ name: 'AbortError' })
  await expect(submitOrder({ ...payload, risk: 'bold' }, { headers })).rejects.toThrow(/different order/)
})
