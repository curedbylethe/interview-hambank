import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useStore } from 'zustand'
import {
  createPortfolioStore,
  selectAmount,
  selectReset,
  selectRisk,
  selectSetAmount,
  selectSetRisk,
} from './portfolioStore'
import { usePortfolioAllocations } from './usePortfolioAllocations'

it('keeps subscriptions narrow and resets both inputs', () => {
  const store = createPortfolioStore()
  const onAmountRender = vi.fn()
  const { result: amount } = renderHook(() => {
    onAmountRender()
    return useStore(store, selectAmount)
  })
  const { result: risk } = renderHook(() => useStore(store, selectRisk))
  const { result: setAmount } = renderHook(() => useStore(store, selectSetAmount))
  const { result: setRisk } = renderHook(() => useStore(store, selectSetRisk))
  const { result: reset } = renderHook(() => useStore(store, selectReset))

  expect(amount.current).toBe('')
  expect(risk.current).toBe('balanced')
  const amountRenderCount = onAmountRender.mock.calls.length

  act(() => setRisk.current('bold'))
  expect(risk.current).toBe('bold')
  expect(onAmountRender).toHaveBeenCalledTimes(amountRenderCount)

  act(() => setAmount.current('۵٬۰۰۰٬۰۰۱'))
  expect(amount.current).toBe('۵٬۰۰۰٬۰۰۱')
  expect(risk.current).toBe('bold')

  act(() => reset.current())
  expect(amount.current).toBe('')
  expect(risk.current).toBe('balanced')
})

it('recalculates exact rial allocations on input changes and clears invalid amounts', () => {
  const store = createPortfolioStore()
  const { setAmount, setRisk, reset } = store.getState()
  const { result } = renderHook(() => usePortfolioAllocations(store))

  expect(result.current).toBeNull()

  act(() => setAmount('۵٬۰۰۰٬۰۰۱'))
  expect(result.current?.map(({ rials }) => rials))
    .toEqual([17_000_004n, 16_500_003n, 16_500_003n])

  act(() => setRisk('conservative'))
  expect(result.current?.map(({ rials }) => rials))
    .toEqual([30_000_006n, 15_000_003n, 5_000_001n])

  act(() => setAmount('5000000'))
  expect(result.current?.map(({ rials }) => rials))
    .toEqual([30_000_000n, 15_000_000n, 5_000_000n])

  act(() => setAmount('۴٬۹۹۹٬۹۹۹'))
  expect(result.current).toBeNull()

  act(() => setAmount('5000000'))
  expect(result.current).toHaveLength(3)
  act(reset)
  expect(result.current).toBeNull()
})
