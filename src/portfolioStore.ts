import { createStore } from 'zustand/vanilla'
import type { RiskLevel } from './money'

type PortfolioState = {
  amount: string
  risk: RiskLevel
  setAmount: (amount: string) => void
  setRisk: (risk: RiskLevel) => void
  reset: () => void
}

export function createPortfolioStore() {
  const initialInputs = { amount: '', risk: 'balanced' } as const

  return createStore<PortfolioState>()((set) => ({
    ...initialInputs,
    setAmount: (amount) => set({ amount }),
    setRisk: (risk) => set({ risk }),
    reset: () => set(initialInputs),
  }))
}

export type PortfolioStore = ReturnType<typeof createPortfolioStore>

export const selectAmount = (state: PortfolioState) => state.amount
export const selectRisk = (state: PortfolioState) => state.risk
export const selectSetAmount = (state: PortfolioState) => state.setAmount
export const selectSetRisk = (state: PortfolioState) => state.setRisk
export const selectReset = (state: PortfolioState) => state.reset
