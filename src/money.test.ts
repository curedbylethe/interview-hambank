import { describe, expect, test } from 'vitest'
import { allocateRials, tomanAmountSchema, tomanToRials, type RiskLevel } from './money'

describe('tomanAmountSchema', () => {
  test.each([
    '5000000', '۵۰۰۰۰۰۰', '٥٠٠٠٠٠٠', '5,000,000', '۵٬۰۰۰٬۰۰۰', ' ٥٬۰۰۰٬000 ',
  ])('normalizes %s at the minimum', (input) => {
    expect(tomanAmountSchema.parse(input)).toBe(5_000_000n)
  })

  test.each([
    '', ' ', '۴٬۹۹۹٬۹۹۹', '-5000000', '−۵۰۰۰۰۰۰', '+5000000', '5000000.0',
    '۵۰۰۰۰۰۰٫۵', '5e6', '0x500000', '۵۰۰۰۰۰۰ تومان', '5 000 000',
    ',5000000', '5,,000,000', '5000,000', '5,000٬000', '5,000,000,', 5_000_000,
  ])('rejects invalid input %s', (input) => {
    expect(tomanAmountSchema.safeParse(input).success).toBe(false)
  })

  test('preserves precision beyond Number.MAX_SAFE_INTEGER', () => {
    const toman = tomanAmountSchema.parse('۹۰۰۷۱۹۹۲۵۴۷۴۰۹۹۳')
    expect(tomanToRials(toman)).toBe(90_071_992_547_409_930n)
  })
})

describe('allocateRials', () => {
  const cases: { risk: RiskLevel; weights: number[]; allocations: bigint[] }[] = [
    { risk: 'conservative', weights: [60, 30, 10], allocations: [30_000_006n, 15_000_003n, 5_000_001n] },
    { risk: 'balanced', weights: [34, 33, 33], allocations: [17_000_004n, 16_500_003n, 16_500_003n] },
    { risk: 'bold', weights: [15, 25, 60], allocations: [7_500_002n, 12_500_002n, 30_000_006n] },
  ]

  test.each(cases)('allocates 5,000,001 toman exactly for $risk', ({ risk, weights, allocations }) => {
    const total = tomanToRials(tomanAmountSchema.parse('۵٬۰۰۰٬۰۰۱'))
    const shares = allocateRials(total, risk)

    expect(total).toBe(50_000_010n)
    expect(shares.map(({ fundId }) => fundId)).toEqual(['fund-1', 'fund-2', 'fund-3'])
    expect(shares.map(({ weight }) => weight)).toEqual(weights)
    expect(shares.map(({ rials }) => rials)).toEqual(allocations)
  })

  test.each(cases)('preserves the total and nonnegative shares for $risk', ({ risk }) => {
    for (const total of [0n, 1n, 2n, 50_000_000n, 50_000_010n, 90_071_992_547_409_930n]) {
      const shares = allocateRials(total, risk)

      expect(shares.reduce((sum, share) => sum + share.rials, 0n)).toBe(total)
      expect(shares.every(({ rials }) => rials >= 0n)).toBe(true)
      expect(shares.reduce((sum, share) => sum + share.weight, 0)).toBe(100)
    }
  })

  test('rejects a negative rial total', () => {
    expect(() => allocateRials(-1n, 'conservative')).toThrow(RangeError)
  })
})
