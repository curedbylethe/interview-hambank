import { z } from 'zod'

export const MINIMUM_TOMAN = 5_000_000n

const localizedDigits = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'
const wholeAmount = /^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,3}(?:٬[0-9]{3})+)$/

export const tomanAmountSchema = z.string()
  .trim()
  .transform((value) => value.replace(/[٠-٩۰-۹]/g, (digit) =>
    String(localizedDigits.indexOf(digit) % 10),
  ))
  .pipe(z.string().regex(wholeAmount, 'مبلغ را به صورت عدد صحیح وارد کنید.'))
  .transform((value) => BigInt(value.replace(/[,٬]/g, '')))
  .refine((value) => value >= MINIMUM_TOMAN, 'حداقل مبلغ ۵٬۰۰۰٬۰۰۰ تومان است.')

export function tomanToRials(toman: bigint): bigint {
  return toman * 10n
}

// The funds are ordered from lower to higher risk.
const fundIds = ['fund-1', 'fund-2', 'fund-3'] as const
const riskWeights = {
  conservative: [60, 30, 10],
  balanced: [34, 33, 33],
  bold: [15, 25, 60],
} as const

export type RiskLevel = keyof typeof riskWeights

export function allocateRials(totalRials: bigint, riskLevel: RiskLevel) {
  if (totalRials < 0n) {
    throw new RangeError('Total rials must be nonnegative.')
  }

  const shares = fundIds.map((fundId, index) => {
    const weight = riskWeights[riskLevel][index]
    const weightedTotal = totalRials * BigInt(weight)

    return {
      allocation: { fundId, weight, rials: weightedTotal / 100n },
      remainder: Number(weightedTotal % 100n),
    }
  })

  const allocated = shares.reduce((sum, share) => sum + share.allocation.rials, 0n)
  const remainingRials = Number(totalRials - allocated)
  // Stable sorting gives equal remainders priority in fund order.
  const rankedShares = [...shares].sort((a, b) => b.remainder - a.remainder)

  for (const share of rankedShares.slice(0, remainingRials)) {
    share.allocation.rials += 1n
  }

  return shares.map(({ allocation }) => allocation)
}
