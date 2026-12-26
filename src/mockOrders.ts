import type { RiskLevel } from './money'

type OrderPayload = { totalRials: bigint; risk: RiskLevel }
type Outcome = 'Success' | 'Failed'
type Order = { id: string; status: 'Pending' | Outcome }
type Submission = { headers: HeadersInit; signal?: AbortSignal }

function delay(signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal?.throwIfAborted()
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort)
      resolve()
    }, 1500)

    function abort() {
      clearTimeout(timer)
      reject(signal?.reason)
    }

    signal?.addEventListener('abort', abort, { once: true })
  })
}

export function createMockOrders(outcome: Outcome = 'Success') {
  const reservations = new Map<string, OrderPayload & { order: Order }>()
  const orders = new Map<string, Order>()

  async function submitOrder({ totalRials, risk }: OrderPayload, { headers, signal }: Submission) {
    signal?.throwIfAborted()
    const key = new Headers(headers).get('Idempotency-Key')
    if (!key?.trim()) throw new Error('Idempotency-Key is required')

    let reservation = reservations.get(key)
    if (!reservation) {
      // Reserve before yielding. Cancellation only stops this caller's wait.
      const order: Order = { id: String(orders.size + 1), status: 'Pending' }
      reservation = { totalRials, risk, order }
      reservations.set(key, reservation)
      orders.set(order.id, order)
    } else if (reservation.totalRials !== totalRials || reservation.risk !== risk) {
      throw new Error('Idempotency-Key already used for a different order')
    }

    await delay(signal)
    return { ...reservation.order }
  }

  async function getOrder(id: string, signal?: AbortSignal) {
    const order = orders.get(id)
    if (!order) throw new Error('Order not found')

    await delay(signal)
    order.status = outcome
    return { ...order }
  }

  return { submitOrder, getOrder }
}
