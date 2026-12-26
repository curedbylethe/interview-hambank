import { QueryClient } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { z } from 'zod'
import { createStore } from 'zustand/vanilla'
import App from './App'

test('the starter counter responds to a click', async () => {
  const user = userEvent.setup()
  render(<App />)

  await user.click(screen.getByRole('button', { name: 'Count is 0' }))

  expect(screen.getByRole('button', { name: 'Count is 1' })).toBeVisible()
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
