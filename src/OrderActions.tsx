import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import type { createMockOrders } from './mockOrders'

type Orders = ReturnType<typeof createMockOrders>
type Payload = Parameters<Orders['submitOrder']>[0]
type Order = Awaited<ReturnType<Orders['submitOrder']>>

const messages = {
  Pending: 'سفارش در حال بررسی است.',
  Success: 'سفارش با موفقیت ثبت شد.',
  Failed: 'ثبت سفارش ناموفق بود.',
}

function OrderStatus({ orders, initial, attempt }: {
  orders: Orders
  initial: Order
  attempt: string
}) {
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['order', attempt, initial.id],
    queryFn: ({ signal }) => orders.getOrder(initial.id, signal),
    initialData: initial,
    staleTime: Infinity,
    retry: false,
    refetchInterval: ({ state }) =>
      state.status !== 'error' && state.data?.status === 'Pending' ? 1500 : false,
  })

  return (
    <>
      <p role="status">{isError ? 'دریافت وضعیت سفارش ممکن نشد.' : messages[data.status]}</p>
      {isError && (
        <button type="button" disabled={isFetching} onClick={() => void refetch({ cancelRefetch: false })}>
          بررسی دوباره وضعیت
        </button>
      )}
    </>
  )
}

export function OrderActions({ orders, payload }: { orders: Orders; payload: Payload }) {
  const [attempt] = useState(() => crypto.randomUUID())
  const active = useRef<AbortController | null>(null)
  const [order, setOrder] = useState<Order>()
  const [state, setState] = useState<'ready' | 'sending' | 'error'>('ready')

  useEffect(() => () => active.current?.abort(), [])

  async function submit() {
    // Acquire before React renders the disabled button. Only a transport error permits resubmission.
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setState('sending')
    try {
      const result = await orders.submitOrder(payload, {
        headers: { 'Idempotency-Key': attempt },
        signal: controller.signal,
      })
      if (!controller.signal.aborted) setOrder(result)
    } catch {
      if (controller.signal.aborted) return
      active.current = null
      setState('error')
    }
  }

  if (order) return <OrderStatus orders={orders} initial={order} attempt={attempt} />

  return (
    <>
      {state === 'error' && <p role="alert">ارسال سفارش ممکن نشد.</p>}
      <button type="button" disabled={state === 'sending'} onClick={submit}>
        {state === 'sending' ? 'در حال ارسال سفارش…' : state === 'error' ? 'تلاش دوباره' : 'تأیید و ثبت سفارش'}
      </button>
    </>
  )
}
