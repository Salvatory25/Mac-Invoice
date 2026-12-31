# Mac-Invoice — Automated Testing & QA Verification

## Test Stack
- **Vitest** + **React Testing Library** + **jsdom** + **@testing-library/jest-dom**
- **TypeScript Strict Mode** (`tsc --noEmit`)
- **Vite Production Bundler** (`vite build`)

## Implemented Automated Test Suites
1. **`src/lib/__tests__/money.test.ts`**
   - IEEE-754 floating-point drift prevention (`3 * 0.1 === 0.3`)
   - Tanzania 18% VAT calculation after line-level discount
   - Fixed discount clamping (never produces negative totals)
   - Multi-line aggregation with document-level discount & proportional tax adjustment
   - Zero-value invoices
   - Partial payment + credit note balance due calculation
   - Multi-currency non-mixing aggregation (`TZS` vs `USD`)
   - Currency formatting (`TZS` 0 decimals, `USD` 2 decimals)
2. **`src/lib/__tests__/permissions.test.ts`**
   - Full RBAC matrix verification for `owner`, `admin`, `accountant`, `sales`, `viewer`, and `null`
   - Verifies Sales cannot manage subscriptions/expenses/refunds, Admin cannot manage subscriptions, Viewer is strictly read-only
3. **`src/components/__tests__/ui.test.tsx`**
   - Button disabled/loading state
   - Financial status badge mapping (`paid`, `overdue`, `partially_paid`, `sent`)
   - Public marketing `HomePage` hero & CTA rendering

## Running Tests
```bash
npm run typecheck
npm test
npm run build
```
