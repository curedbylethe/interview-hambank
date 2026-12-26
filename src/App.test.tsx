import { QueryClient } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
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
