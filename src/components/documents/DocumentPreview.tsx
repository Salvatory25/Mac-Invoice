import { formatMoney } from '@/lib/money';
import { formatDate } from '@/lib/utils';
import { normalizeTemplateStyle } from '@/lib/templates';
import type {
  BusinessSnapshot,
  CustomerSnapshot,
  DocumentLineItem,
  TemplateStyle,
} from '@/types/database';

export interface DocumentPreviewProps {
  title: string;
  subtitle?: string;
  docNumber: string;
  status: string;
  issueDate: string;
  secondaryDateLabel?: string;
  secondaryDate?: string | null;
  currency: string;
  templateStyle?: TemplateStyle;
  business: BusinessSnapshot | null;
  customer: CustomerSnapshot | null;
  items: DocumentLineItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  totalAmount: number;
  amountPaid?: number;
  amountCredited?: number;
  balanceDue?: number;
  paymentInstructions?: string | null;
  terms?: string | null;
  notes?: string | null;
  footerNote?: string | null;
}

export function DocumentPreview(props: DocumentPreviewProps) {
  const style = normalizeTemplateStyle(props.templateStyle);
  const biz = props.business;
  const cust = props.customer;
  const finalBalance = props.balanceDue ?? props.totalAmount;

  const LogoImg = ({ darkBg = false }: { darkBg?: boolean }) =>
    biz?.logo_url ? (
      <img
        src={biz.logo_url}
        alt={biz.name || 'Business Logo'}
        crossOrigin="anonymous"
        className={`h-14 max-w-[160px] object-contain ${darkBg ? 'rounded bg-white/95 p-1.5' : ''}`}
      />
    ) : null;

  // =========================================================================
  // TEMPLATE 5: COBALT & SUN (Image 5) — Cobalt outer frame + yellow header
  // =========================================================================
  if (style === 'cobalt_yellow') {
    return (
      <div className="print-container mx-auto flex min-h-[1123px] w-full max-w-[900px] flex-col overflow-hidden rounded-xl bg-[#4a62a8] p-5 text-white shadow-lg sm:p-8">
        {/* Top Cobalt Header */}
        <div className="flex flex-col justify-between gap-6 sm:flex-row">
          <div className="space-y-3">
            <span className="inline-block bg-[#f2cf57] px-4 py-1.5 text-sm font-extrabold uppercase tracking-wider text-neutral-900">
              {props.title}
            </span>
            {props.subtitle ? (
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#f2cf57]">
                {props.subtitle}
              </p>
            ) : null}
            <div>
              <p className="text-[11px] uppercase tracking-wider text-white/75">Billed To</p>
              <p className="text-lg font-bold">{cust?.company_name || cust?.name || 'Customer'}</p>
              {cust?.company_name && cust?.name ? (
                <p className="text-xs text-white/80">Attn: {cust.name}</p>
              ) : null}
              <p className="text-xs text-white/75">
                {[cust?.address, cust?.city, cust?.country].filter(Boolean).join(', ')}
              </p>
            </div>
            <div className="space-y-0.5 border-t border-white/20 pt-2.5 text-xs text-white/90">
              <p>Document #: <strong>{props.docNumber}</strong></p>
              <p>Issue Date: {formatDate(props.issueDate)}</p>
              {props.secondaryDateLabel && props.secondaryDate ? (
                <p>{props.secondaryDateLabel}: {formatDate(props.secondaryDate)}</p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 sm:items-end sm:text-right">
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <LogoImg darkBg />
              <p className="text-lg font-extrabold tracking-tight">{biz?.name}</p>
              <p className="text-xs text-white/75">
                {[biz?.phone, biz?.email].filter(Boolean).join(' • ')}
              </p>
              <p className="text-xs text-white/75">
                {[biz?.address_line1, biz?.city, biz?.country].filter(Boolean).join(', ')}
              </p>
              {biz?.tin_number ? (
                <p className="text-[11px] text-white/75">
                  TIN: {biz.tin_number} {biz.vrn_number ? `• VRN: ${biz.vrn_number}` : ''}
                </p>
              ) : null}
            </div>

            <div className="pt-2">
              <p className="text-xs uppercase tracking-wider text-white/80">Total Due</p>
              <p className="text-2xl font-extrabold tabular-nums text-[#f2cf57]">
                {formatMoney(finalBalance, props.currency)}
              </p>
            </div>
          </div>
        </div>

        {/* Floating Yellow Header + Inner White Sheet */}
        <div className="mt-7 flex flex-1 flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white text-neutral-900 shadow-md">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed border-collapse text-left text-xs">
              <thead className="bg-[#f2cf57] text-neutral-900">
                <tr className="border-b border-neutral-300">
                  <th className="w-[7%] whitespace-nowrap border-r border-neutral-900/15 px-3 py-3 text-center font-bold">NO</th>
                  <th className="w-[45%] border-r border-neutral-900/15 px-4 py-3 font-bold">DESCRIPTION</th>
                  <th className="w-[14%] whitespace-nowrap border-r border-neutral-900/15 px-3 py-3 text-right font-bold">QTY</th>
                  <th className="w-[17%] whitespace-nowrap border-r border-neutral-900/15 px-3 py-3 text-right font-bold">PRICE</th>
                  <th className="w-[17%] whitespace-nowrap px-4 py-3 text-right font-bold">TOTAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {props.items.map((item, idx) => (
                  <tr key={item.id ?? idx} className={idx % 2 === 1 ? 'bg-neutral-50/70' : ''}>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-3 py-3 text-center text-neutral-500">{idx + 1}</td>
                    <td className="break-words border-r border-neutral-200 px-4 py-3 font-medium text-neutral-900">{item.description}</td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-3 py-3 text-right tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-3 py-3 text-right tabular-nums">
                      {formatMoney(item.unit_price, props.currency)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">
                      {formatMoney(item.line_total, props.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end border-t border-neutral-200 p-6">
            <TotalsBlock props={props} accentHex="#f2cf57" textOnAccent="dark" />
          </div>

          {/* Pinned A4 Footer */}
          <div className="mt-auto border-t border-neutral-200 bg-neutral-50/60">
            <div className="grid gap-5 p-6 text-xs text-neutral-600 sm:grid-cols-3">
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-neutral-900">Payment Instructions</p>
                <p className="mt-1 whitespace-pre-line">{props.paymentInstructions || '—'}</p>
              </div>
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-neutral-900">Terms &amp; Conditions</p>
                <p className="mt-1 whitespace-pre-line">{props.terms || '—'}</p>
              </div>
              <div className="sm:text-right">
                <p className="font-bold text-neutral-900">Authorized Signatory</p>
                <p className="mt-4 font-semibold text-neutral-900">
                  {biz?.authorized_signature_name || biz?.name}
                </p>
                {biz?.authorized_signature_title ? (
                  <p className="text-[11px] text-neutral-500">{biz.authorized_signature_title}</p>
                ) : null}
              </div>
            </div>
            <div className="bg-[#4a62a8] px-6 py-3 text-center text-xs font-medium text-white">
              {props.footerNote || 'Thank you for doing business with us'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 2: CHARCOAL & GOLD (Image 2) — Dark charcoal header + gold stripe
  // =========================================================================
  if (style === 'charcoal_gold') {
    return (
      <div className="print-container mx-auto flex min-h-[1123px] w-full max-w-[900px] flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-900 shadow-sm">
        <div className="border-b-4 border-[#f5c518] bg-[#3d3d3d] px-6 py-7 text-white sm:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <LogoImg darkBg />
              <div>
                <h2 className="text-xl font-extrabold text-[#f5c518]">{biz?.name}</h2>
                <p className="text-xs text-neutral-300">
                  {[biz?.address_line1, biz?.city, biz?.country].filter(Boolean).join(', ')}
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-3xl font-extrabold tracking-tight uppercase">{props.title}</p>
              <p className="mt-1 font-mono text-xs text-neutral-300">
                {props.title} No : #{props.docNumber}
              </p>
              {props.subtitle ? (
                <p className="mt-0.5 text-[11px] font-semibold text-[#f5c518]">{props.subtitle}</p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-6 p-6 sm:p-8">
          <div className="grid gap-6 border-b border-neutral-200 pb-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-neutral-400">Invoice to</p>
              <p className="mt-1 text-base font-bold text-neutral-900">
                {cust?.company_name || cust?.name}
              </p>
              <p className="text-xs text-neutral-500">
                {[cust?.phone, cust?.email].filter(Boolean).join(' • ')}
              </p>
              <p className="text-xs text-neutral-500">
                {[cust?.address, cust?.city, cust?.country].filter(Boolean).join(', ')}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-semibold text-neutral-400">Total Due</p>
              <p className="text-2xl font-extrabold tabular-nums text-neutral-900">
                {formatMoney(finalBalance, props.currency)}
              </p>
              <p className="mt-1 text-xs text-neutral-600">
                Issued: {formatDate(props.issueDate)}
                {props.secondaryDate ? ` • ${props.secondaryDateLabel}: ${formatDate(props.secondaryDate)}` : ''}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-md border border-neutral-200">
            <table className="w-full table-fixed border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-300">
                  <th className="w-[50%] border-r border-neutral-900/15 bg-[#f5c518] px-4 py-3 font-bold text-neutral-950">Description</th>
                  <th className="w-[18%] whitespace-nowrap border-r border-neutral-900/15 bg-[#f5c518] px-4 py-3 text-right font-bold text-neutral-950">Price</th>
                  <th className="w-[14%] whitespace-nowrap border-r border-white/20 bg-[#6b7280] px-4 py-3 text-right font-bold text-white">Qty</th>
                  <th className="w-[18%] whitespace-nowrap bg-[#6b7280] px-4 py-3 text-right font-bold text-white">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {props.items.map((item, idx) => (
                  <tr key={item.id ?? idx} className={idx % 2 === 1 ? 'bg-neutral-50' : ''}>
                    <td className="break-words border-r border-neutral-200 px-4 py-3 text-neutral-800">{item.description}</td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3 text-right tabular-nums">
                      {formatMoney(item.unit_price, props.currency)}
                    </td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3 text-right tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">
                      {formatMoney(item.line_total, props.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-6 pt-2 sm:grid-cols-2">
            <div className="text-xs text-neutral-600">
              {props.notes ? (
                <div>
                  <p className="font-bold text-neutral-900">Note:</p>
                  <p className="mt-1 whitespace-pre-line">{props.notes}</p>
                </div>
              ) : null}
            </div>
            <TotalsBlock props={props} accentHex="#f5c518" textOnAccent="dark" />
          </div>

          {/* Pinned A4 Footer */}
          <div className="mt-auto space-y-5 pt-6">
            <div className="grid gap-5 border-t border-neutral-200 pt-5 text-xs text-neutral-600 sm:grid-cols-3">
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-neutral-900">Payment Info:</p>
                <p className="mt-1 whitespace-pre-line">{props.paymentInstructions || '—'}</p>
              </div>
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-neutral-900">Terms &amp; Conditions:</p>
                <p className="mt-1 whitespace-pre-line">{props.terms || '—'}</p>
              </div>
              <div className="sm:text-right">
                <p className="font-bold text-neutral-900">Authorized Signatory</p>
                <p className="mt-4 font-semibold text-neutral-900">
                  {biz?.authorized_signature_name || biz?.name}
                </p>
                {biz?.authorized_signature_title ? (
                  <p className="text-[11px] text-neutral-500">{biz.authorized_signature_title}</p>
                ) : null}
              </div>
            </div>
            <FooterMeta biz={biz} footerNote={props.footerNote} />
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 3: CORPORATE NAVY (Image 3) — Left navy bar + steel-blue Total col
  // =========================================================================
  if (style === 'corporate_navy') {
    return (
      <div className="print-container mx-auto flex min-h-[1123px] w-full max-w-[900px] overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-900 shadow-sm">
        <div className="w-3 shrink-0 bg-[#1c4168] sm:w-4" />
        <div className="flex flex-1 flex-col gap-6 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 pb-5 sm:flex-row">
            <div className="flex items-start gap-3">
              <LogoImg />
              <div>
                <h2 className="text-lg font-extrabold uppercase tracking-tight text-[#1c4168]">
                  {biz?.name}
                </h2>
                <p className="text-xs text-neutral-500">
                  {[biz?.address_line1, biz?.city, biz?.country].filter(Boolean).join(', ')}
                </p>
                <p className="text-xs text-neutral-500">
                  {[biz?.email, biz?.phone].filter(Boolean).join(' • ')}
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-2xl font-extrabold uppercase text-[#1c4168]">{props.title}</p>
              <p className="text-xs font-semibold text-neutral-600">DATE: {formatDate(props.issueDate)}</p>
              <p className="mt-1 font-mono text-xs text-neutral-500">NO: {props.docNumber}</p>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Document Status
              </p>
              <p className="mt-1 text-lg font-extrabold uppercase text-[#1c4168]">
                {props.subtitle || props.status.replace(/_/g, ' ')}
              </p>
              {props.secondaryDate ? (
                <p className="mt-1 text-xs text-neutral-500">
                  {props.secondaryDateLabel}: {formatDate(props.secondaryDate)}
                </p>
              ) : null}
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Billed To
              </p>
              <p className="mt-1 text-sm font-bold text-[#1c4168]">
                {cust?.company_name || cust?.name}
              </p>
              <p className="text-xs text-neutral-500">
                {[cust?.address, cust?.city, cust?.country].filter(Boolean).join(', ')}
              </p>
              <p className="text-xs text-neutral-500">
                {[cust?.phone, cust?.email].filter(Boolean).join(' • ')}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-md border border-neutral-200">
            <table className="w-full table-fixed border-collapse text-left text-xs">
              <thead className="border-b border-neutral-200 bg-slate-50 text-neutral-700">
                <tr>
                  <th className="w-[7%] whitespace-nowrap border-r border-neutral-200 px-3 py-3 text-center font-semibold">No</th>
                  <th className="w-[45%] border-r border-neutral-200 px-4 py-3 font-semibold">Item Description</th>
                  <th className="w-[17%] whitespace-nowrap border-r border-neutral-200 px-3 py-3 text-right font-semibold">Price</th>
                  <th className="w-[13%] whitespace-nowrap border-r border-neutral-200 px-3 py-3 text-right font-semibold">Qty</th>
                  <th className="w-[18%] whitespace-nowrap bg-[#2c6aa0] px-4 py-3 text-right font-bold text-white">TOTAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {props.items.map((item, idx) => (
                  <tr key={item.id ?? idx}>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-3 py-3 text-center text-neutral-500">{idx + 1}.</td>
                    <td className="break-words border-r border-neutral-200 px-4 py-3 font-medium text-neutral-900">{item.description}</td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-3 py-3 text-right tabular-nums">
                      {formatMoney(item.unit_price, props.currency)}
                    </td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-3 py-3 text-right tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="whitespace-nowrap bg-[#2c6aa0] px-4 py-3 text-right font-semibold tabular-nums text-white">
                      {formatMoney(item.line_total, props.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid items-start gap-6 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Total Due
              </p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#1c4168]">
                {formatMoney(finalBalance, props.currency)}
              </p>
              {props.notes ? (
                <p className="mt-3 border-t border-slate-200 pt-2.5 text-xs text-neutral-600 whitespace-pre-line">
                  {props.notes}
                </p>
              ) : null}
            </div>
            <TotalsBlock props={props} accentHex="#2c6aa0" textOnAccent="light" />
          </div>

          {/* Pinned A4 Footer */}
          <div className="mt-auto pt-6">
            <div className="grid gap-5 border-t border-neutral-200 pt-5 text-xs text-neutral-600 sm:grid-cols-3">
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-[#1c4168]">Payment Info:</p>
                <p className="mt-1 whitespace-pre-line">{props.paymentInstructions || '—'}</p>
              </div>
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-[#1c4168]">Terms &amp; Conditions:</p>
                <p className="mt-1 whitespace-pre-line">{props.terms || '—'}</p>
              </div>
              <div className="sm:text-right">
                <p className="font-bold text-[#1c4168]">Authorized Signatory</p>
                <p className="mt-4 font-semibold text-neutral-900">
                  {biz?.authorized_signature_name || biz?.name}
                </p>
                {biz?.authorized_signature_title ? (
                  <p className="text-[11px] text-neutral-500">{biz.authorized_signature_title}</p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 4: GEOMETRIC INDIGO & AMBER (Image 4)
  // =========================================================================
  if (style === 'geometric_amber') {
    return (
      <div className="print-container mx-auto flex min-h-[1123px] w-full max-w-[900px] overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-900 shadow-sm">
        {/* Geometric Pattern Left Border */}
        <div className="flex w-7 shrink-0 flex-col sm:w-10" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="flex-1"
              style={{
                background:
                  i % 2 === 0
                    ? 'linear-gradient(135deg, #f5b82e 50%, #504a93 50%)'
                    : 'radial-gradient(circle at 0% 50%, #504a93 55%, #f5b82e 56%)',
              }}
            />
          ))}
        </div>

        <div className="flex flex-1 flex-col gap-6 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <LogoImg />
              <span className="text-base font-bold text-[#504a93]">{biz?.name}</span>
            </div>
            <p className="text-3xl font-extrabold uppercase tracking-wide text-[#504a93]">
              {props.title}
            </p>
          </div>

          <div className="h-1 w-full rounded-full bg-gradient-to-r from-[#f5b82e] via-[#f5b82e] to-[#504a93]" />

          <div className="grid gap-6 text-xs sm:grid-cols-2">
            <div className="space-y-1">
              <p className="font-bold uppercase text-[#f5b82e]">Document Number</p>
              <p className="font-mono text-sm font-bold text-[#504a93]">{props.docNumber}</p>
              <p className="pt-2 font-bold uppercase text-[#f5b82e]">Issue Date</p>
              <p className="font-semibold text-neutral-800">{formatDate(props.issueDate)}</p>
              {props.secondaryDate ? (
                <p className="text-neutral-500">
                  {props.secondaryDateLabel}: {formatDate(props.secondaryDate)}
                </p>
              ) : null}
            </div>
            <div className="space-y-1 sm:text-right">
              <p className="font-bold uppercase text-[#f5b82e]">Invoice To</p>
              <p className="text-sm font-bold text-[#504a93]">
                {cust?.company_name || cust?.name}
              </p>
              <p className="text-neutral-500">
                {[cust?.phone, cust?.email].filter(Boolean).join(' • ')}
              </p>
              <p className="text-neutral-500">
                {[cust?.address, cust?.city, cust?.country].filter(Boolean).join(', ')}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-md border border-neutral-200">
            <table className="w-full table-fixed border-collapse text-left text-xs">
              <thead className="bg-[#504a93] text-white">
                <tr>
                  <th className="w-[50%] border-r border-white/20 px-4 py-3 font-bold">Description</th>
                  <th className="w-[18%] whitespace-nowrap border-r border-white/20 px-4 py-3 text-right font-bold">Price</th>
                  <th className="w-[14%] whitespace-nowrap border-r border-white/20 px-4 py-3 text-right font-bold">Qty</th>
                  <th className="w-[18%] whitespace-nowrap px-4 py-3 text-right font-bold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {props.items.map((item, idx) => (
                  <tr key={item.id ?? idx} className={idx % 2 === 1 ? 'bg-neutral-50/70' : ''}>
                    <td className="break-words border-r border-neutral-200 px-4 py-3 font-medium text-neutral-900">{item.description}</td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3 text-right tabular-nums">
                      {formatMoney(item.unit_price, props.currency)}
                    </td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3 text-right tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">
                      {formatMoney(item.line_total, props.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-6 pt-2 sm:grid-cols-2">
            <div className="text-xs text-neutral-600">
              {props.notes ? (
                <div>
                  <p className="font-bold text-[#504a93]">Note:</p>
                  <p className="mt-1 whitespace-pre-line">{props.notes}</p>
                </div>
              ) : null}
            </div>
            <TotalsBlock props={props} accentHex="#504a93" textOnAccent="light" />
          </div>

          {/* Pinned A4 Footer */}
          <div className="mt-auto space-y-5 pt-6">
            <div className="grid gap-5 border-t border-neutral-200 pt-5 text-xs text-neutral-600 sm:grid-cols-3">
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-[#504a93]">Payment Method:</p>
                <p className="mt-1 whitespace-pre-line">{props.paymentInstructions || '—'}</p>
              </div>
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-[#504a93]">Terms &amp; Conditions:</p>
                <p className="mt-1 whitespace-pre-line">{props.terms || '—'}</p>
              </div>
              <div className="sm:text-right">
                <p className="font-bold text-[#504a93]">Authorized Signatory</p>
                <p className="mt-4 font-semibold text-neutral-900">
                  {biz?.authorized_signature_name || biz?.name}
                </p>
                {biz?.authorized_signature_title ? (
                  <p className="text-[11px] text-neutral-500">{biz.authorized_signature_title}</p>
                ) : null}
              </div>
            </div>
            <FooterMeta biz={biz} footerNote={props.footerNote} />
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 6: OBSIDIAN & LIME — Signature MacTech Digital obsidian + lime
  // =========================================================================
  if (style === 'obsidian_lime') {
    return (
      <div className="print-container mx-auto flex min-h-[1123px] w-full max-w-[900px] flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-900 shadow-sm">
        <div className="border-b-4 border-[#a3d929] bg-[#070a06] px-6 py-7 text-white sm:px-9">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <LogoImg darkBg />
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-white">{biz?.name}</h2>
                <p className="text-xs text-neutral-400">
                  {[biz?.address_line1, biz?.city, biz?.country].filter(Boolean).join(', ')}
                </p>
                <p className="text-xs text-neutral-400">
                  {[biz?.email, biz?.phone].filter(Boolean).join(' • ')}
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <span className="inline-block rounded-full bg-[#a3d929] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-neutral-950">
                {props.title}
              </span>
              <p className="mt-2 font-mono text-sm font-bold text-white">#{props.docNumber}</p>
              <p className="text-xs text-neutral-400">Issued: {formatDate(props.issueDate)}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-6 p-6 sm:p-9">
          <div className="grid gap-6 border-b border-neutral-200 pb-5 text-xs sm:grid-cols-2">
            <div>
              <p className="font-bold uppercase tracking-wider text-neutral-400">Billed To</p>
              <p className="mt-1 text-base font-bold text-neutral-950">
                {cust?.company_name || cust?.name}
              </p>
              <p className="text-neutral-600">
                {[cust?.address, cust?.city, cust?.country].filter(Boolean).join(', ')}
              </p>
              <p className="text-neutral-500">
                {[cust?.phone, cust?.email].filter(Boolean).join(' • ')}
              </p>
            </div>
            <div className="rounded-lg border border-[#a3d929]/40 bg-[#f6fbe9] p-4 sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                Balance Due
              </p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#070a06]">
                {formatMoney(finalBalance, props.currency)}
              </p>
              {props.secondaryDate ? (
                <p className="mt-1 text-xs font-medium text-neutral-600">
                  {props.secondaryDateLabel}: {formatDate(props.secondaryDate)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="overflow-x-auto rounded-md border border-neutral-200">
            <table className="w-full table-fixed border-collapse text-left text-xs">
              <thead className="bg-[#070a06] text-white">
                <tr>
                  <th className="w-[50%] border-r border-white/15 px-4 py-3 font-semibold">Description</th>
                  <th className="w-[18%] whitespace-nowrap border-r border-white/15 px-4 py-3 text-right font-semibold">Unit Price</th>
                  <th className="w-[14%] whitespace-nowrap border-r border-white/15 px-4 py-3 text-right font-semibold">Qty</th>
                  <th className="w-[18%] whitespace-nowrap px-4 py-3 text-right font-semibold text-[#a3d929]">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {props.items.map((item, idx) => (
                  <tr key={item.id ?? idx} className={idx % 2 === 1 ? 'bg-neutral-50/80' : ''}>
                    <td className="break-words border-r border-neutral-200 px-4 py-3.5 font-medium text-neutral-900">
                      {item.description}
                    </td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3.5 text-right tabular-nums">
                      {formatMoney(item.unit_price, props.currency)}
                    </td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3.5 text-right tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-bold tabular-nums text-neutral-950">
                      {formatMoney(item.line_total, props.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-6 pt-2 sm:grid-cols-2">
            <div className="text-xs text-neutral-600">
              {props.notes ? (
                <div>
                  <p className="font-bold text-neutral-900">Notes:</p>
                  <p className="mt-1 whitespace-pre-line">{props.notes}</p>
                </div>
              ) : null}
            </div>
            <TotalsBlock props={props} accentHex="#a3d929" textOnAccent="dark" />
          </div>

          {/* Pinned A4 Footer */}
          <div className="mt-auto space-y-5 pt-6">
            <div className="grid gap-5 border-t border-neutral-200 pt-5 text-xs text-neutral-600 sm:grid-cols-3">
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-[#070a06]">Payment Info:</p>
                <p className="mt-1 whitespace-pre-line">{props.paymentInstructions || '—'}</p>
              </div>
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-[#070a06]">Terms &amp; Conditions:</p>
                <p className="mt-1 whitespace-pre-line">{props.terms || '—'}</p>
              </div>
              <div className="sm:text-right">
                <p className="font-bold text-[#070a06]">Authorized Signatory</p>
                <p className="mt-4 font-semibold text-neutral-900">
                  {biz?.authorized_signature_name || biz?.name}
                </p>
                {biz?.authorized_signature_title ? (
                  <p className="text-[11px] text-neutral-500">{biz.authorized_signature_title}</p>
                ) : null}
              </div>
            </div>
            <div className="rounded-md bg-[#070a06] px-4 py-2.5 text-center text-xs font-medium text-[#a3d929]">
              {props.footerNote || 'Thank you for your business!'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 7: EMERALD EXECUTIVE — Forest emerald + warm gold corporate
  // =========================================================================
  if (style === 'emerald_executive') {
    return (
      <div className="print-container mx-auto flex min-h-[1123px] w-full max-w-[900px] flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-900 shadow-sm">
        <div className="border-b-4 border-[#d97706] bg-[#064e3b] px-6 py-7 text-white sm:px-9">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <LogoImg darkBg />
              <div>
                <h2 className="text-xl font-extrabold text-white">{biz?.name}</h2>
                <p className="text-xs text-emerald-100/80">
                  {[biz?.address_line1, biz?.city, biz?.country].filter(Boolean).join(', ')}
                </p>
                {biz?.tin_number ? (
                  <p className="text-[11px] text-emerald-200/80">
                    TIN: {biz.tin_number} {biz.vrn_number ? `• VRN: ${biz.vrn_number}` : ''}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-3xl font-extrabold uppercase tracking-wide text-amber-300">
                {props.title}
              </p>
              <p className="mt-1 font-mono text-xs text-emerald-100">NO: {props.docNumber}</p>
              <p className="text-xs text-emerald-200/80">Date: {formatDate(props.issueDate)}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-6 p-6 sm:p-9">
          <div className="grid gap-6 border-b border-neutral-200 pb-5 text-xs sm:grid-cols-2">
            <div>
              <p className="font-bold uppercase tracking-wider text-[#064e3b]">Client Details</p>
              <p className="mt-1 text-base font-bold text-neutral-900">
                {cust?.company_name || cust?.name}
              </p>
              <p className="text-neutral-600">
                {[cust?.address, cust?.city, cust?.country].filter(Boolean).join(', ')}
              </p>
              <p className="text-neutral-500">
                {[cust?.phone, cust?.email].filter(Boolean).join(' • ')}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="font-bold uppercase tracking-wider text-[#064e3b]">Document Summary</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#064e3b]">
                {formatMoney(finalBalance, props.currency)}
              </p>
              {props.secondaryDate ? (
                <p className="mt-1 text-neutral-600">
                  {props.secondaryDateLabel}: {formatDate(props.secondaryDate)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="overflow-x-auto rounded-md border border-neutral-200">
            <table className="w-full table-fixed border-collapse text-left text-xs">
              <thead className="bg-[#064e3b] text-white">
                <tr>
                  <th className="w-[50%] border-r border-white/15 px-4 py-3 font-semibold">Item Description</th>
                  <th className="w-[18%] whitespace-nowrap border-r border-white/15 px-4 py-3 text-right font-semibold">Unit Price</th>
                  <th className="w-[14%] whitespace-nowrap border-r border-white/15 px-4 py-3 text-right font-semibold">Qty</th>
                  <th className="w-[18%] whitespace-nowrap px-4 py-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {props.items.map((item, idx) => (
                  <tr key={item.id ?? idx} className={idx % 2 === 1 ? 'bg-emerald-50/40' : ''}>
                    <td className="break-words border-r border-neutral-200 px-4 py-3.5 font-medium text-neutral-900">
                      {item.description}
                    </td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3.5 text-right tabular-nums">
                      {formatMoney(item.unit_price, props.currency)}
                    </td>
                    <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3.5 text-right tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-[#064e3b]">
                      {formatMoney(item.line_total, props.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-6 pt-2 sm:grid-cols-2">
            <div className="text-xs text-neutral-600">
              {props.notes ? (
                <div>
                  <p className="font-bold text-[#064e3b]">Note:</p>
                  <p className="mt-1 whitespace-pre-line">{props.notes}</p>
                </div>
              ) : null}
            </div>
            <TotalsBlock props={props} accentHex="#064e3b" textOnAccent="light" />
          </div>

          {/* Pinned A4 Footer */}
          <div className="mt-auto space-y-4 pt-6">
            <div className="grid gap-5 border-t border-neutral-200 pt-5 text-xs text-neutral-600 sm:grid-cols-3">
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-[#064e3b]">Payment Info:</p>
                <p className="mt-1 whitespace-pre-line">{props.paymentInstructions || '—'}</p>
              </div>
              <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
                <p className="font-bold text-[#064e3b]">Terms &amp; Conditions:</p>
                <p className="mt-1 whitespace-pre-line">{props.terms || '—'}</p>
              </div>
              <div className="sm:text-right">
                <p className="font-bold text-[#064e3b]">Authorized Signatory</p>
                <p className="mt-4 font-semibold text-neutral-900">
                  {biz?.authorized_signature_name || biz?.name}
                </p>
                {biz?.authorized_signature_title ? (
                  <p className="text-[11px] text-neutral-500">{biz.authorized_signature_title}</p>
                ) : null}
              </div>
            </div>
            <FooterMeta biz={biz} footerNote={props.footerNote} />
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 8: MINIMAL SWISS SLATE — Ultra-crisp architectural monochrome
  // =========================================================================
  if (style === 'minimal_slate') {
    return (
      <div className="print-container mx-auto flex min-h-[1123px] w-full max-w-[900px] flex-col overflow-hidden rounded-xl border border-neutral-300 bg-white p-6 text-neutral-950 shadow-sm sm:p-10">
        <div className="flex flex-col justify-between gap-6 border-b-2 border-neutral-950 pb-6 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <LogoImg />
            <h2 className="text-xl font-black uppercase tracking-tight">{biz?.name}</h2>
            <p className="text-xs text-neutral-600">
              {[biz?.address_line1, biz?.city, biz?.country].filter(Boolean).join(', ')}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-3xl font-black uppercase tracking-[0.12em] text-neutral-950">
              {props.title}
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-neutral-700">
              {props.docNumber} • {formatDate(props.issueDate)}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 border-b border-neutral-200 pb-6 text-xs sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">
              Billed To
            </p>
            <p className="mt-1 text-base font-bold text-neutral-950">
              {cust?.company_name || cust?.name}
            </p>
            <p className="text-neutral-600">
              {[cust?.address, cust?.city, cust?.country].filter(Boolean).join(', ')}
            </p>
            <p className="text-neutral-500">
              {[cust?.phone, cust?.email].filter(Boolean).join(' • ')}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">
              Amount Due
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-neutral-950">
              {formatMoney(finalBalance, props.currency)}
            </p>
            {props.secondaryDate ? (
              <p className="mt-1 text-neutral-600">
                {props.secondaryDateLabel}: {formatDate(props.secondaryDate)}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-7 overflow-x-auto border-y-2 border-neutral-950">
          <table className="w-full table-fixed border-collapse text-left text-xs">
            <thead className="border-b border-neutral-950 bg-neutral-100 text-neutral-950">
              <tr>
                <th className="w-[50%] border-r border-neutral-300 px-4 py-3 font-bold uppercase tracking-wider">Description</th>
                <th className="w-[18%] whitespace-nowrap border-r border-neutral-300 px-4 py-3 text-right font-bold uppercase tracking-wider">Rate</th>
                <th className="w-[14%] whitespace-nowrap border-r border-neutral-300 px-4 py-3 text-right font-bold uppercase tracking-wider">Qty</th>
                <th className="w-[18%] whitespace-nowrap px-4 py-3 text-right font-bold uppercase tracking-wider">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {props.items.map((item, idx) => (
                <tr key={item.id ?? idx}>
                  <td className="break-words border-r border-neutral-200 px-4 py-3.5 font-medium text-neutral-900">
                    {item.description}
                  </td>
                  <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3.5 text-right tabular-nums">
                    {formatMoney(item.unit_price, props.currency)}
                  </td>
                  <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3.5 text-right tabular-nums">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-bold tabular-nums">
                    {formatMoney(item.line_total, props.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="text-xs text-neutral-600">
            {props.notes ? (
              <div>
                <p className="font-bold uppercase tracking-wider text-neutral-900">Notes</p>
                <p className="mt-1 whitespace-pre-line">{props.notes}</p>
              </div>
            ) : null}
          </div>
          <TotalsBlock props={props} accentHex="#0f172a" textOnAccent="light" />
        </div>

        {/* Pinned A4 Footer */}
        <div className="mt-auto pt-8">
          <div className="grid gap-5 border-t-2 border-neutral-950 pt-5 text-xs text-neutral-600 sm:grid-cols-3">
            <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
              <p className="font-bold uppercase tracking-wider text-neutral-950">Payment Info</p>
              <p className="mt-1 whitespace-pre-line">{props.paymentInstructions || '—'}</p>
            </div>
            <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
              <p className="font-bold uppercase tracking-wider text-neutral-950">Terms &amp; Conditions</p>
              <p className="mt-1 whitespace-pre-line">{props.terms || '—'}</p>
            </div>
            <div className="sm:text-right">
              <p className="font-bold uppercase tracking-wider text-neutral-950">Authorized Signatory</p>
              <p className="mt-4 font-bold text-neutral-950">
                {biz?.authorized_signature_name || biz?.name}
              </p>
              {biz?.authorized_signature_title ? (
                <p className="text-[11px] text-neutral-500">{biz.authorized_signature_title}</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TEMPLATE 1 (DEFAULT): ROYAL VIOLET (Image 1) — Clean white + violet bars
  // =========================================================================
  return (
    <div className="print-container mx-auto flex min-h-[1123px] w-full max-w-[900px] flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white p-6 text-neutral-900 shadow-sm sm:p-9">
      <div className="flex flex-col justify-between gap-6 border-b border-neutral-200 pb-6 sm:flex-row">
        <div className="space-y-2">
          <LogoImg />
          <h2 className="text-xl font-extrabold text-neutral-900">
            {biz?.name || 'Business Name'}
          </h2>
        </div>
        <div className="sm:text-right">
          <p className="text-3xl font-extrabold uppercase tracking-wide text-[#5b5096]">
            {props.title}
          </p>
          <p className="mt-1 text-xs font-semibold text-neutral-700">
            {formatDate(props.issueDate)} • #{props.docNumber}
          </p>
          {props.subtitle ? (
            <p className="mt-0.5 text-[11px] font-semibold text-[#5b5096]">{props.subtitle}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-6 grid gap-6 text-xs sm:grid-cols-2">
        <div className="sm:border-r sm:border-neutral-200 sm:pr-6">
          <p className="font-bold text-neutral-900">Office Address</p>
          <p className="mt-1 text-neutral-600">
            {[biz?.address_line1, biz?.city, biz?.country].filter(Boolean).join(', ') || '—'}
          </p>
          {biz?.phone ? <p className="mt-1 font-semibold text-neutral-800">{biz.phone}</p> : null}
          {biz?.tin_number ? (
            <p className="mt-0.5 text-neutral-500">
              TIN: {biz.tin_number} {biz.vrn_number ? `• VRN: ${biz.vrn_number}` : ''}
            </p>
          ) : null}
        </div>
        <div className="sm:text-right">
          <p className="font-bold text-neutral-900">To :</p>
          <p className="mt-1 text-sm font-bold text-neutral-900">
            {cust?.company_name || cust?.name}
          </p>
          <p className="text-neutral-600">
            {[cust?.address, cust?.city, cust?.country].filter(Boolean).join(', ')}
          </p>
          <p className="text-neutral-500">
            {[cust?.email, cust?.phone].filter(Boolean).join(' • ')}
          </p>
        </div>
      </div>

      <div className="mt-7 overflow-x-auto rounded-md border border-neutral-200">
        <table className="w-full table-fixed border-collapse text-left text-xs">
          <thead className="bg-[#5b5096] text-white">
            <tr>
              <th className="w-[50%] border-r border-white/20 px-4 py-3 font-semibold">Items Description</th>
              <th className="w-[18%] whitespace-nowrap border-r border-white/20 px-4 py-3 text-right font-semibold">Unit Price</th>
              <th className="w-[14%] whitespace-nowrap border-r border-white/20 px-4 py-3 text-right font-semibold">Qty</th>
              <th className="w-[18%] whitespace-nowrap px-4 py-3 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {props.items.map((item, idx) => (
              <tr key={item.id ?? idx} className={idx % 2 === 1 ? 'bg-neutral-50/70' : ''}>
                <td className="break-words border-r border-neutral-200 px-4 py-3.5 font-medium text-neutral-900">{item.description}</td>
                <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3.5 text-right tabular-nums">
                  {formatMoney(item.unit_price, props.currency)}
                </td>
                <td className="whitespace-nowrap border-r border-neutral-200 px-4 py-3.5 text-right tabular-nums">
                  {item.quantity} {item.unit}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums">
                  {formatMoney(item.line_total, props.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 grid gap-6 border-t border-neutral-200 pt-6 sm:grid-cols-2">
        <div className="space-y-2 text-xs text-neutral-600">
          {props.notes ? (
            <div>
              <p className="font-bold text-neutral-900">Note:</p>
              <p className="mt-1 whitespace-pre-line">{props.notes}</p>
            </div>
          ) : null}
          <p className="pt-4 text-sm font-bold text-[#5b5096]">
            {props.footerNote || 'Thank you for your Business'}
          </p>
        </div>
        <TotalsBlock props={props} accentHex="#5b5096" textOnAccent="light" />
      </div>

      {/* Pinned A4 Footer */}
      <div className="mt-auto pt-8">
        <div className="grid gap-5 border-t border-neutral-200 pt-5 text-xs text-neutral-600 sm:grid-cols-3">
          <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
            <p className="font-bold text-neutral-900">Questions?</p>
            <p className="mt-1">Email: {biz?.email || '—'}</p>
            <p>Call: {biz?.phone || '—'}</p>
          </div>
          <div className="sm:border-r sm:border-neutral-200 sm:pr-4">
            <p className="font-bold text-neutral-900">Payment Info :</p>
            <p className="mt-1 whitespace-pre-line">{props.paymentInstructions || '—'}</p>
          </div>
          <div>
            <p className="font-bold text-neutral-900">Terms &amp; Conditions:</p>
            <p className="mt-1 whitespace-pre-line">{props.terms || '—'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function TotalsBlock({
  props,
  accentHex,
  textOnAccent,
}: {
  props: DocumentPreviewProps;
  accentHex: string;
  textOnAccent: 'light' | 'dark';
}) {
  const finalBalance = props.balanceDue ?? props.totalAmount;
  return (
    <div className="ml-auto w-full max-w-xs overflow-hidden rounded-md border border-neutral-200 text-xs">
      <div className="divide-y divide-neutral-200 bg-white">
        <div className="flex justify-between px-4 py-2 text-neutral-600">
          <span className="font-semibold">SUBTOTAL :</span>
          <span className="whitespace-nowrap font-semibold tabular-nums">
            {formatMoney(props.subtotal, props.currency)}
          </span>
        </div>
        {props.discountTotal > 0 ? (
          <div className="flex justify-between px-4 py-2 text-neutral-600">
            <span className="font-semibold">DISCOUNT :</span>
            <span className="whitespace-nowrap font-semibold tabular-nums text-red-600">
              -{formatMoney(props.discountTotal, props.currency)}
            </span>
          </div>
        ) : null}
        <div className="flex justify-between px-4 py-2 text-neutral-600">
          <span className="font-semibold">TAX :</span>
          <span className="whitespace-nowrap font-semibold tabular-nums">
            {formatMoney(props.taxTotal, props.currency)}
          </span>
        </div>
        {typeof props.amountPaid === 'number' && props.amountPaid > 0 ? (
          <div className="flex justify-between px-4 py-2 text-emerald-700">
            <span className="font-semibold">PAID :</span>
            <span className="whitespace-nowrap font-semibold tabular-nums">
              -{formatMoney(props.amountPaid, props.currency)}
            </span>
          </div>
        ) : null}
        {typeof props.amountCredited === 'number' && props.amountCredited > 0 ? (
          <div className="flex justify-between px-4 py-2 text-blue-700">
            <span className="font-semibold">CREDITED :</span>
            <span className="whitespace-nowrap font-semibold tabular-nums">
              -{formatMoney(props.amountCredited, props.currency)}
            </span>
          </div>
        ) : null}
      </div>
      <table
        className="w-full border-collapse"
        style={{
          backgroundColor: accentHex,
          color: textOnAccent === 'light' ? '#ffffff' : '#0f172a',
        }}
      >
        <tbody>
          <tr>
            <td className="px-4 py-3 text-left align-middle text-sm font-extrabold leading-none">
              TOTAL DUE :
            </td>
            <td className="whitespace-nowrap px-4 py-3 text-right align-middle text-sm font-extrabold leading-none tabular-nums">
              {formatMoney(finalBalance, props.currency)}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function FooterMeta({
  biz,
  footerNote,
}: {
  biz: BusinessSnapshot | null;
  footerNote?: string | null;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-200 pt-4 text-xs text-neutral-500">
      <span>{footerNote || 'Thank you for your business!'}</span>
      {biz?.authorized_signature_name ? (
        <span className="font-semibold text-neutral-800">
          Signed: {biz.authorized_signature_name}
          {biz.authorized_signature_title ? ` (${biz.authorized_signature_title})` : ''}
        </span>
      ) : null}
    </div>
  );
}
