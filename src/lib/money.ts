import Decimal from 'decimal.js';
import type { DocumentLineItem } from '@/types/database';

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
  locale: string;
}

export const SUPPORTED_CURRENCIES: Record<string, CurrencyConfig> = {
  TZS: { code: 'TZS', symbol: 'TZS', name: 'Tanzanian Shilling', decimals: 0, locale: 'en-TZ' },
  KES: { code: 'KES', symbol: 'KES', name: 'Kenyan Shilling', decimals: 2, locale: 'en-KE' },
  UGX: { code: 'UGX', symbol: 'UGX', name: 'Ugandan Shilling', decimals: 0, locale: 'en-UG' },
  RWF: { code: 'RWF', symbol: 'RWF', name: 'Rwandan Franc', decimals: 0, locale: 'en-RW' },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, locale: 'en-IE' },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2, locale: 'en-GB' },
  ZAR: { code: 'ZAR', symbol: 'R', name: 'South African Rand', decimals: 2, locale: 'en-ZA' },
};

export function toDecimal(value: number | string | Decimal | null | undefined): Decimal {
  if (value === null || value === undefined || value === '') return new Decimal(0);
  return new Decimal(value);
}

export function roundMoney(value: Decimal | number | string, decimals = 2): number {
  return toDecimal(value).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toNumber();
}

export function calculateLineItem(input: {
  quantity: number | string;
  unit_price: number | string;
  discount_type?: 'none' | 'percent' | 'fixed';
  discount_value?: number | string;
  tax_rate?: number | string;
}): {
  line_subtotal: number;
  line_discount: number;
  line_tax: number;
  line_total: number;
} {
  const qty = toDecimal(input.quantity);
  const price = toDecimal(input.unit_price);
  const rawSubtotal = qty.mul(price);

  let discount = new Decimal(0);
  const discountType = input.discount_type ?? 'none';
  const discountVal = toDecimal(input.discount_value ?? 0);

  if (discountType === 'percent') {
    const clampedPct = Decimal.min(Decimal.max(discountVal, 0), 100);
    discount = rawSubtotal.mul(clampedPct).div(100);
  } else if (discountType === 'fixed') {
    discount = Decimal.min(Decimal.max(discountVal, 0), rawSubtotal);
  }

  const taxableBase = Decimal.max(rawSubtotal.minus(discount), 0);
  const taxRate = Decimal.max(toDecimal(input.tax_rate ?? 0), 0);
  const tax = taxableBase.mul(taxRate).div(100);
  const total = taxableBase.plus(tax);

  return {
    line_subtotal: roundMoney(rawSubtotal, 2),
    line_discount: roundMoney(discount, 2),
    line_tax: roundMoney(tax, 2),
    line_total: roundMoney(total, 2),
  };
}

export function calculateDocumentTotals(
  items: Array<
    Pick<
      DocumentLineItem,
      'quantity' | 'unit_price' | 'discount_type' | 'discount_value' | 'tax_rate'
    >
  >,
  docDiscountType: 'none' | 'percent' | 'fixed' = 'none',
  docDiscountValue: number | string = 0
): {
  subtotal: number;
  item_discount_total: number;
  doc_discount_total: number;
  discount_total: number;
  tax_total: number;
  total_amount: number;
} {
  let subtotalAcc = new Decimal(0);
  let itemDiscountAcc = new Decimal(0);
  let itemTaxAcc = new Decimal(0);

  for (const item of items) {
    const calc = calculateLineItem(item);
    subtotalAcc = subtotalAcc.plus(calc.line_subtotal);
    itemDiscountAcc = itemDiscountAcc.plus(calc.line_discount);
    itemTaxAcc = itemTaxAcc.plus(calc.line_tax);
  }

  const afterItemDiscount = Decimal.max(subtotalAcc.minus(itemDiscountAcc), 0);
  let docDiscount = new Decimal(0);
  const docDiscVal = toDecimal(docDiscountValue);

  if (docDiscountType === 'percent') {
    const clampedPct = Decimal.min(Decimal.max(docDiscVal, 0), 100);
    docDiscount = afterItemDiscount.mul(clampedPct).div(100);
  } else if (docDiscountType === 'fixed') {
    docDiscount = Decimal.min(Decimal.max(docDiscVal, 0), afterItemDiscount);
  }

  // If document-level discount is applied, proportionally adjust tax if subtotal > 0
  let adjustedTax = itemTaxAcc;
  if (docDiscount.gt(0) && afterItemDiscount.gt(0)) {
    const ratio = Decimal.max(afterItemDiscount.minus(docDiscount), 0).div(afterItemDiscount);
    adjustedTax = itemTaxAcc.mul(ratio);
  }

  const totalDiscount = itemDiscountAcc.plus(docDiscount);
  const netBeforeTax = Decimal.max(subtotalAcc.minus(totalDiscount), 0);
  const grandTotal = netBeforeTax.plus(adjustedTax);

  return {
    subtotal: roundMoney(subtotalAcc, 2),
    item_discount_total: roundMoney(itemDiscountAcc, 2),
    doc_discount_total: roundMoney(docDiscount, 2),
    discount_total: roundMoney(totalDiscount, 2),
    tax_total: roundMoney(adjustedTax, 2),
    total_amount: roundMoney(grandTotal, 2),
  };
}

export function calculateBalanceDue(
  totalAmount: number | string,
  amountPaid: number | string,
  amountCredited: number | string = 0
): number {
  const balance = toDecimal(totalAmount)
    .minus(toDecimal(amountPaid))
    .minus(toDecimal(amountCredited));
  return roundMoney(Decimal.max(balance, 0), 2);
}

export function formatMoney(amount: number | string | null | undefined, currencyCode = 'TZS'): string {
  const config = SUPPORTED_CURRENCIES[currencyCode] ?? {
    code: currencyCode,
    symbol: currencyCode,
    name: currencyCode,
    decimals: 2,
    locale: 'en-US',
  };
  const numeric = roundMoney(toDecimal(amount), config.decimals);
  const formattedNumber = new Intl.NumberFormat(config.locale, {
    minimumFractionDigits: config.decimals,
    maximumFractionDigits: config.decimals,
  }).format(numeric);

  if (['USD', 'EUR', 'GBP', 'ZAR'].includes(config.code)) {
    return `${config.symbol}${formattedNumber}`;
  }
  return `${config.code} ${formattedNumber}`;
}

export function sumMoneyByCurrency<T>(
  records: T[],
  getCurrency: (r: T) => string,
  getAmount: (r: T) => number | string
): Record<string, number> {
  const totals: Record<string, Decimal> = {};
  for (const record of records) {
    const currency = getCurrency(record) || 'TZS';
    totals[currency] = (totals[currency] ?? new Decimal(0)).plus(toDecimal(getAmount(record)));
  }
  const result: Record<string, number> = {};
  for (const [currency, dec] of Object.entries(totals)) {
    result[currency] = roundMoney(dec, 2);
  }
  return result;
}
