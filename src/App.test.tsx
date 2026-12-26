import { createMockOrders } from './mockOrders'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, onTestFinished, test, vi } from 'vitest'
import { z } from 'zod'
import { createStore } from 'zustand/vanilla'
import App from './App'

test('only valid amounts allow review and editing preserves the portfolio', async () => {
  const user = userEvent.setup()
  render(<App />)
  const input = screen.getByRole('textbox', { name: 'مبلغ سرمایه‌گذاری' })
  const next = screen.getByRole('button', { name: 'ادامه و بررسی سبد' })
  expect(next).toBeDisabled()
  await user.type(input, '۴٬۹۹۹٬۹۹۹')
  expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(input).toHaveAccessibleDescription('حداقل مبلغ ۵٬۰۰۰٬۰۰۰ تومان است.')
  fireEvent.submit(next.closest('form')!)
  expect(next).toBeDisabled()

  await user.clear(input)
  await user.type(input, '۵٬۰۰۰٬۰۰۰')
  expect(input).toHaveAccessibleDescription('۵۰٬۰۰۰٬۰۰۰ ریال')
  expect(input).toHaveAttribute('aria-invalid', 'false')
  await user.click(screen.getByRole('radio', { name: 'جسور' }))
  await user.click(next)
  expect(screen.getByRole('heading', { name: 'بررسی سبد' })).toBeVisible()
  expect(screen.getByText('۳۰٬۰۰۰٬۰۰۰ ریال')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'ویرایش سبد' }))
  expect(screen.getByRole('textbox')).toHaveValue('۵٬۰۰۰٬۰۰۰')
  expect(screen.getByRole('radio', { name: 'جسور' })).toBeChecked()
})

test('keyboard risk changes recalculate exact shares and invalid edits clear rials', async () => {
  const user = userEvent.setup()
  render(<App />)
  const input = screen.getByRole('textbox')
  await user.type(input, '5000001')
  await user.tab()
  expect(screen.getByRole('radio', { name: 'متعادل' })).toHaveFocus()
  expect(screen.getByText('۱۷٬۰۰۰٬۰۰۴ ریال')).toBeVisible()
  await user.keyboard('{ArrowUp}')
  expect(screen.getByRole('radio', { name: 'محافظه‌کار' })).toBeChecked()
  const rows = screen.getAllByRole('listitem')
  expect(rows[0]).toHaveTextContent('۶۰٪۳۰٬۰۰۰٬۰۰۶ ریال')
  expect(rows[1]).toHaveTextContent('۳۰٪۱۵٬۰۰۰٬۰۰۳ ریال')
  expect(rows[2]).toHaveTextContent('۱۰٪۵٬۰۰۰٬۰۰۱ ریال')
  await user.type(input, '.5')
  expect(screen.queryByText(/ریال/)).toBeNull()
  expect(screen.getByRole('button')).toBeDisabled()
})

test('the query client fetches and caches data', async () => {
  const client = new QueryClient()
  const queryKey = ['foundation']

  await client.fetchQuery({ queryKey, queryFn: () => 'ready' })

  expect(client.getQueryData(queryKey)).toBe('ready')
  client.clear()
})

test('Zod validates a value stored with Zustand', () => {
  const count = z.number().int().nonnegative()
  const store = createStore<{ count: number }>(() => ({ count: 0 }))

  store.setState({ count: count.parse(1) })

  expect(store.getState().count).toBe(1)
  expect(count.safeParse(-1).success).toBe(false)
})

function reviewOrder() {
  vi.useFakeTimers()
  onTestFinished(() => { vi.useRealTimers() })
  const api = createMockOrders()
  const submit = vi.spyOn(api, 'submitOrder')
  const poll = vi.spyOn(api, 'getOrder')
  render(<QueryClientProvider client={new QueryClient()}><App orders={api} /></QueryClientProvider>)
  enterReview()
  return { submit, poll }
}

function enterReview(amount = '5000000') {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: amount } })
  fireEvent.click(screen.getByText('ادامه و بررسی سبد'))
}

function confirmOrder() {
  fireEvent.click(screen.getByText('تأیید و ثبت سفارش'))
}

async function advance(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms) })
}

test.each([
  ['Success', 'سفارش با موفقیت ثبت شد.'],
  ['Failed', 'ثبت سفارش ناموفق بود.'],
] as const)('locks synchronously and polls until %s', async (status, message) => {
  const { submit, poll } = reviewOrder()
  // Re-enter before the first handler returns and React commits the disabled state.
  const original = createMockOrders().submitOrder
  submit.mockImplementationOnce((payload, options) => {
    confirmOrder()
    return original(payload, options)
  })
  poll.mockResolvedValueOnce({ id: '1', status: 'Pending' }).mockResolvedValue({ id: '1', status })
  confirmOrder()
  expect(submit).toHaveBeenCalledTimes(1)
  expect(submit.mock.calls[0][0]).toEqual({ totalRials: 50000000n, risk: 'balanced' })
  await advance(1500)
  await advance(1499)
  expect(poll).not.toHaveBeenCalled()
  await advance(1)
  expect(poll).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('تأیید و ثبت سفارش')).toBeNull()
  await advance(1501)
  expect(screen.getByRole('status')).toHaveTextContent(message)
  await advance(6000)
  expect(poll).toHaveBeenCalledTimes(2)
})

function key(options: { headers: HeadersInit }) {
  return new Headers(options.headers).get('Idempotency-Key')
}

test('retries submission with the same key and retries a status error without submitting', async () => {
  const { submit, poll } = reviewOrder()
  submit.mockRejectedValueOnce(new Error('offline'))
  poll.mockRejectedValueOnce(new Error('offline'))
  confirmOrder()
  await advance(0)
  fireEvent.click(screen.getByText('تلاش دوباره'))
  expect(key(submit.mock.calls[0][1])).toBeTruthy()
  expect(key(submit.mock.calls[1][1])).toBe(key(submit.mock.calls[0][1]))
  await advance(1500)
  await advance(1501)
  fireEvent.click(screen.getByText('بررسی دوباره وضعیت'))
  await advance(1501)
  expect(screen.getByRole('status')).toHaveTextContent('سفارش با موفقیت ثبت شد.')
  expect(submit).toHaveBeenCalledTimes(2)
})

test('editing aborts submission and a late rejection cannot unlock the next order', async () => {
  const { submit } = reviewOrder()
  let reject!: (error: Error) => void
  submit.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail }))
  confirmOrder()
  fireEvent.click(screen.getByText('ویرایش سبد'))
  expect(submit.mock.calls[0][1].signal?.aborted).toBe(true)
  enterReview()
  confirmOrder()
  expect(key(submit.mock.calls[1][1])).not.toBe(key(submit.mock.calls[0][1]))
  await act(async () => reject(new Error('late')))
  expect(screen.getByText('در حال ارسال سفارش…')).toBeDisabled()
  await advance(1500)
  expect(screen.getByRole('status')).toHaveTextContent('در حال بررسی')
})

test('editing aborts polling and a late result cannot replace the next order', async () => {
  const { poll } = reviewOrder()
  let finish!: () => void
  poll.mockImplementationOnce(id => new Promise(resolve => {
    finish = () => resolve({ id, status: 'Failed' })
  }))
  confirmOrder()
  await advance(1500)
  await advance(1500)
  fireEvent.click(screen.getByText('ویرایش سبد'))
  expect(poll.mock.calls[0][1]?.aborted).toBe(true)
  enterReview('6000000')
  confirmOrder()
  await advance(1500)
  await advance(3001)
  expect(screen.getByRole('status')).toHaveTextContent('سفارش با موفقیت ثبت شد.')
  finish()
  await advance(4500)
  expect(poll.mock.calls.map(([id]) => id)).toEqual(['1', '2'])
  expect(screen.getByRole('status')).toHaveTextContent('سفارش با موفقیت ثبت شد.')
})
