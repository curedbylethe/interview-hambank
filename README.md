# Hambank Mini-Flow

تخصیص و ثبت سفارش سبد سرمایه‌گذاری

Hambank Mini-Flow is a Persian-language investment demo for people who want to see how their risk preference splits an investment across three funds before placing a simulated order.

**Project status.** The app supports portfolio entry, review and simulated order tracking. It uses React, Vite, strict TypeScript, and Tailwind CSS. The entry point provides a TanStack Query client. Zustand and Zod are available for state management and validation. The investment flow below describes the acceptance criteria. All order data should stay in the browser.

## Run locally

Use Node.js 22.12 or later and npm. From the directory containing [package.json](package.json), run

```sh
npm ci
npm run dev
```

Open the **Local** URL that Vite prints. Enter **۵۰۰۰۰۰۰** and select **جسور**. Check that the third fund shows **۶۰٪** and **۳۰٬۰۰۰٬۰۰۰ ریال**. Choose **ادامه و بررسی سبد** to review the portfolio. Select **تأیید و ثبت سفارش** to submit. The app checks status every 1.5 seconds until the order succeeds or fails. Select **ویرایش سبد** to stop tracking and return to the form.

## Verification

- `npm run lint` checks the JavaScript configuration and TypeScript source.
- `npm run typecheck` runs the TypeScript compiler without emitting files.
- `npm test` runs Vitest with jsdom, React Testing Library, and jest-dom matchers.
- `npm run build` creates the production bundle in `dist/`.
- `npm run preview` serves the production bundle locally after a build.

## Investment flow acceptance criteria

### 1. Enter an amount and choose a risk level

The React and TypeScript interface should use Tailwind CSS for a mobile-first, right-to-left layout that fits a 390 px screen.

1. Enter **۴٬۹۹۹٬۹۹۹ تومان**. Zod should report the minimum amount immediately.
2. Enter **۵٬۰۰۰٬۰۰۰ تومان**. The error should clear and **۵۰٬۰۰۰٬۰۰۰ ریال** should appear below the input. One toman equals ten rials.
3. Choose **محافظه‌کار** (conservative), **متعادل** (balanced), or **جسور** (bold). Each fund should show its percentage and amount in rials.

Zustand should store the amount and risk level. Changing either should recalculate all three allocations. For example, entering **۵٬۰۰۰٬۰۰۱ تومان** must produce three whole-rial amounts totaling exactly **۵۰٬۰۰۰٬۰۱۰ ریال**, even when a percentage yields a fraction of a rial.

### 2. Confirm and track the order

- Include an `Idempotency-Key` header when submitting to the client-side mock API. A repeated key must refer to the same order.
- Block further submissions while the order is pending, including rapid double clicks.
- Use TanStack Query to poll the mock API until it returns `Success` or `Failed`. Simulate a 1.5-second delay.
- If the user goes back or changes the amount or risk level, abort the active request with `AbortController` and stop polling. Ignore any late response from the previous order.

## Test overlapping requests

The [existing tests](src/App.test.tsx) check portfolio entry and review, order retries, cancellation and both terminal outcomes. They exercise these overlapping requests with Vitest and React Testing Library.

| Scenario | Expected result |
| --- | --- |
| Activate confirmation twice before the first request resolves. | The mock API receives one submission. |
| Start order A, go back during polling, change the amount, and submit order B. Resolve A after B. | Polling for A stops and the screen keeps showing B’s status. |
