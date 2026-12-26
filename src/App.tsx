import { useState } from 'react'
import { useStore } from 'zustand'
import { allocateRials, MINIMUM_TOMAN, tomanAmountSchema, tomanToRials } from './money'
import {
  createPortfolioStore, selectAmount, selectRisk, selectSetAmount, selectSetRisk,
} from './portfolioStore'
import { usePortfolioAllocations } from './usePortfolioAllocations'
import { createMockOrders } from './mockOrders'
import { OrderActions } from './OrderActions'
import './App.css'

const profiles = [
  ['conservative', 'محافظه‌کار'],
  ['balanced', 'متعادل'],
  ['bold', 'جسور'],
] as const
const format = new Intl.NumberFormat('fa-IR').format
const colors = ['#08766d', '#6773de', '#e68b36']

function App({ orders }: { orders?: ReturnType<typeof createMockOrders> }) {
  const [api] = useState(() => orders ?? createMockOrders())
  const [store] = useState(createPortfolioStore)
  const amount = useStore(store, selectAmount)
  const risk = useStore(store, selectRisk)
  const setAmount = useStore(store, selectSetAmount)
  const setRisk = useStore(store, selectSetRisk)
  const allocations = usePortfolioAllocations(store)
  const [review, setReview] = useState(false)
  const parsed = tomanAmountSchema.safeParse(amount)
  const error = amount && parsed.error?.issues[0].message
  // Preview the profile weights even before a valid amount is entered.
  const funds = allocations ?? allocateRials(0n, risk)

  return (
    <main className="mx-auto max-w-lg px-4 py-6 sm:py-12">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold">{review ? 'بررسی سبد' : 'ساخت سبد سرمایه‌گذاری'}</h1>
        <span className="font-bold text-teal-800">هم‌بانک</span>
      </header>
      <form className="grid grid-cols-1 gap-6" onSubmit={(event) => {
        event.preventDefault()
        if (allocations) setReview(true)
      }}>
        {review ? (
          <section tabIndex={-1} ref={(node) => node?.focus()} aria-label="خلاصه سبد">
            <p>مبلغ سرمایه‌گذاری</p>
            <strong className="text-xl">{parsed.success && format(tomanToRials(parsed.data))} ریال</strong>
            <p>ریسک‌پذیری {profiles.find(([key]) => key === risk)?.[1]}</p>
          </section>
        ) : (
          <>
            <div>
              <label htmlFor="amount" className="font-bold">مبلغ سرمایه‌گذاری</label>
              <div className="amount mt-2 flex items-center gap-2 rounded-xl border px-4 py-3">
                <input id="amount" className="w-0 min-w-0 flex-1 text-start text-xl font-bold"
                  inputMode="numeric" placeholder="۰" required value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  aria-describedby="equivalent" aria-invalid={Boolean(error)} />
                <span>تومان</span>
              </div>
              <p id="equivalent" role="status" className="mt-2 text-sm">
                {parsed.success ? `${format(tomanToRials(parsed.data))} ریال` :
                  error || `حداقل مبلغ ${format(MINIMUM_TOMAN)} تومان است.`}
              </p>
            </div>
            <fieldset className="min-w-0">
              <legend className="mb-3 font-bold">میزان ریسک‌پذیری</legend>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                {profiles.map(([key, label]) => (
                  <label key={key} className="risk cursor-pointer rounded-lg py-3 text-center text-sm">
                    <input type="radio" name="risk" className="sr-only" value={key}
                      checked={risk === key} onChange={() => setRisk(key)} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
        <section className="rounded-2xl bg-slate-50 p-4" aria-labelledby="allocation">
          <h2 id="allocation" className="font-bold">ترکیب سبد</h2>
          <div className="my-4 flex h-3 gap-1 overflow-hidden rounded-full" aria-hidden="true">
            {funds.map(({ fundId, weight }, index) => (
              <span key={fundId} style={{ flex: weight, background: colors[index] }} />
            ))}
          </div>
          <ul aria-live="polite" className="divide-y divide-slate-200 text-sm">
            {funds.map(({ fundId, weight, rials }, index) => (
              <li key={fundId} className="flex flex-wrap items-center gap-2 py-3">
                <span className="size-2.5 rounded-full" style={{ background: colors[index] }} />
                صندوق {format(index + 1)}
                <span className="text-slate-600">{format(weight)}٪</span>
                <strong className="ms-auto">{allocations ? `${format(rials)} ریال` : '—'}</strong>
              </li>
            ))}
          </ul>
        </section>
        {review && parsed.success && (
          <OrderActions orders={api} payload={{ totalRials: tomanToRials(parsed.data), risk }} />
        )}
        {review ? (
          <button key="edit" type="button" onClick={() => setReview(false)}>ویرایش سبد</button>
        ) : (
          <button key="continue" type="submit" disabled={!allocations}>ادامه و بررسی سبد</button>
        )}
      </form>
    </main>
  )
}

export default App
