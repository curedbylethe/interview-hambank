import { useMemo } from 'react'
import { useStore } from 'zustand'
import { allocateRials, tomanAmountSchema, tomanToRials } from './money'
import { selectAmount, selectRisk, type PortfolioStore } from './portfolioStore'

export function usePortfolioAllocations(store: PortfolioStore) {
  const amount = useStore(store, selectAmount)
  const risk = useStore(store, selectRisk)

  return useMemo(() => {
    const parsedAmount = tomanAmountSchema.safeParse(amount)
    if (!parsedAmount.success) return null

    return allocateRials(tomanToRials(parsedAmount.data), risk)
  }, [amount, risk])
}
