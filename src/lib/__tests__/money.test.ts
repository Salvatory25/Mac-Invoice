import { describe, expect, it } from 'vitest';
import {
  calculateBalanceDue,
  calculateDocumentTotals,
  calculateLineItem,
  formatMoney,
  sumMoneyByCurrency,
} from '@/lib/money';

describe('Financial Decimal Engine (Zero Floating-Point Drift)', () => {
  it('avoids IEEE-754 floating-point drift on decimal prices and quantities', () => {
    const res = calculateLineItem({
      quantity: 3,
      unit_price: 0.1,
      discount_type: 'none',
      discount_value: 0,
      tax_rate: 0,
    });
    expect(res.line_subtotal).toBe(0.3);
    expect(res.line_total).toBe(0.3);
  });

  it('accurately calculates Tanzania 18% VAT after percentage line discount', () => {
    const res = calculateLineItem({
      quantity: 2,
      unit_price: 100000,
      discount_type: 'percent',
      discount_value: 10,
      tax_rate: 18,
    });
    // Subtotal = 200,000; 10% discount = 20,000; taxable = 180,000; 18% VAT = 32,400; total = 212,400
    expect(res.line_subtotal).toBe(200000);
    expect(res.line_discount).toBe(20000);
    expect(res.line_tax).toBe(32400);
    expect(res.line_total).toBe(212400);
  });

  it('clamps fixed discount so line total never becomes negative', () => {
    const res = calculateLineItem({
      quantity: 1,
      unit_price: 50000,
      discount_type: 'fixed',
      discount_value: 75000,
      tax_rate: 18,
    });
    expect(res.line_discount).toBe(50000);
    expect(res.line_tax).toBe(0);
    expect(res.line_total).toBe(0);
  });

  it('aggregates multiple line items with document-level discount and proportional tax adjustment', () => {
    const totals = calculateDocumentTotals(
      [
        { quantity: 2, unit_price: 50000, discount_type: 'none', discount_value: 0, tax_rate: 18 },
        { quantity: 1, unit_price: 100000, discount_type: 'none', discount_value: 0, tax_rate: 18 },
      ],
      'percent',
      10
    );
    // Subtotal = 200,000; doc discount 10% = 20,000; net = 180,000; 18% tax = 32,400; total = 212,400
    expect(totals.subtotal).toBe(200000);
    expect(totals.discount_total).toBe(20000);
    expect(totals.tax_total).toBe(32400);
    expect(totals.total_amount).toBe(212400);
  });

  it('supports zero-value invoices safely', () => {
    const totals = calculateDocumentTotals([
      { quantity: 1, unit_price: 0, discount_type: 'none', discount_value: 0, tax_rate: 18 },
    ]);
    expect(totals.total_amount).toBe(0);
  });

  it('calculates remaining balance due across partial payments and credit notes', () => {
    expect(calculateBalanceDue(250000, 100000, 50000)).toBe(100000);
    expect(calculateBalanceDue(250000, 250000, 0)).toBe(0);
    expect(calculateBalanceDue(250000, 300000, 0)).toBe(0);
  });

  it('never mixes currencies when summing financial records', () => {
    const grouped = sumMoneyByCurrency(
      [
        { currency: 'TZS', amount: 150000 },
        { currency: 'TZS', amount: 50000 },
        { currency: 'USD', amount: 120.5 },
        { currency: 'USD', amount: 79.5 },
      ],
      (r) => r.currency,
      (r) => r.amount
    );
    expect(grouped).toEqual({ TZS: 200000, USD: 200 });
  });

  it('formats TZS with zero decimals and USD with two decimals', () => {
    expect(formatMoney(1250000, 'TZS')).toContain('TZS');
    expect(formatMoney(1250000, 'TZS')).toContain('1,250,000');
    expect(formatMoney(99.5, 'USD')).toBe('$99.50');
  });
});
