import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatMoney } from '@/lib/money';
import { formatDate, getPaymentMethodLabel } from '@/lib/utils';
import type {
  CreditNote,
  DeliveryNote,
  DocumentLineItem,
  Invoice,
  ProformaInvoice,
  Quotation,
  Receipt,
  TemplateStyle,
} from '@/types/database';

function hexToRgb(hex: string | undefined): [number, number, number] {
  const clean = (hex || '#0b1d3a').replace('#', '');
  if (clean.length !== 6) return [11, 29, 58];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [isNaN(r) ? 11 : r, isNaN(g) ? 29 : g, isNaN(b) ? 58 : b];
}

interface GenericDocPdfInput {
  title: string;
  subtitle?: string;
  docNumber: string;
  status: string;
  issueDate: string;
  secondaryDateLabel?: string;
  secondaryDate?: string | null;
  currency: string;
  templateStyle?: TemplateStyle;
  business: {
    name?: string;
    email?: string | null;
    phone?: string | null;
    address_line1?: string | null;
    city?: string | null;
    country?: string | null;
    tin_number?: string | null;
    vrn_number?: string | null;
    brand_primary_color?: string;
    authorized_signature_name?: string | null;
    authorized_signature_title?: string | null;
  } | null;
  customer: {
    name?: string;
    company_name?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    tax_id?: string | null;
  } | null;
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
  filename: string;
}

export function generateBusinessDocumentPdf(input: GenericDocPdfInput): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  const primaryRgb = hexToRgb(input.business?.brand_primary_color);
  const style = input.templateStyle ?? 'classic_navy';

  // Header styling by template
  if (style === 'classic_navy') {
    doc.setFillColor(...primaryRgb);
    doc.rect(0, 0, pageWidth, 108, 'F');
    doc.setTextColor(255, 255, 255);
  } else if (style === 'executive_slate') {
    doc.setFillColor(241, 245, 249);
    doc.rect(0, 0, pageWidth, 108, 'F');
    doc.setFillColor(...primaryRgb);
    doc.rect(0, 0, pageWidth, 8, 'F');
    doc.setTextColor(15, 23, 42);
  } else {
    doc.setDrawColor(...primaryRgb);
    doc.setLineWidth(2);
    doc.line(margin, 98, pageWidth - margin, 98);
    doc.setTextColor(15, 23, 42);
  }

  // Business Name & Metadata (Left)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(input.business?.name || 'Mac-Invoice Business', margin, 40);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const bizLines = [
    [input.business?.address_line1, input.business?.city, input.business?.country].filter(Boolean).join(', '),
    [input.business?.email, input.business?.phone].filter(Boolean).join('  |  '),
    [
      input.business?.tin_number ? `TIN: ${input.business.tin_number}` : '',
      input.business?.vrn_number ? `VRN: ${input.business.vrn_number}` : '',
    ]
      .filter(Boolean)
      .join('  |  '),
  ].filter(Boolean);
  bizLines.forEach((line, idx) => {
    doc.text(line, margin, 56 + idx * 12);
  });

  // Document Title & Number (Right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(input.title.toUpperCase(), pageWidth - margin, 42, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`# ${input.docNumber}`, pageWidth - margin, 58, { align: 'right' });
  if (input.subtitle) {
    doc.setFontSize(8);
    doc.text(input.subtitle, pageWidth - margin, 72, { align: 'right' });
  }
  doc.setFontSize(8.5);
  doc.text(`Status: ${input.status.replace(/_/g, ' ').toUpperCase()}`, pageWidth - margin, 86, {
    align: 'right',
  });

  // Reset to dark text
  doc.setTextColor(15, 23, 42);
  let y = 132;

  // Bill To + Dates
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('BILL TO', margin, y);
  doc.text('DOCUMENT DETAILS', pageWidth - 210, y);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  const custTitle = input.customer?.company_name || input.customer?.name || 'Customer';
  doc.text(custTitle, margin, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const custLines = [
    input.customer?.company_name && input.customer?.name ? `Attn: ${input.customer.name}` : '',
    [input.customer?.address, input.customer?.city, input.customer?.country].filter(Boolean).join(', '),
    [input.customer?.email, input.customer?.phone].filter(Boolean).join(' | '),
    input.customer?.tax_id ? `Tax ID / TIN: ${input.customer.tax_id}` : '',
  ].filter(Boolean);
  custLines.forEach((line, idx) => {
    doc.text(line, margin, y + 30 + idx * 12);
  });

  const metaRows: Array<[string, string]> = [
    ['Issue Date:', formatDate(input.issueDate)],
    ...(input.secondaryDateLabel && input.secondaryDate
      ? [[`${input.secondaryDateLabel}:`, formatDate(input.secondaryDate)] as [string, string]]
      : []),
    ['Currency:', input.currency],
  ];
  metaRows.forEach(([label, val], idx) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, pageWidth - 210, y + 16 + idx * 14);
    doc.setFont('helvetica', 'normal');
    doc.text(val, pageWidth - margin, y + 16 + idx * 14, { align: 'right' });
  });

  y = y + Math.max(custLines.length * 12 + 38, metaRows.length * 14 + 34);

  // Line Items Table
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Description', 'Qty', 'Unit Price', 'Discount', 'Tax %', 'Line Total']],
    body: input.items.map((item) => [
      item.description,
      `${item.quantity} ${item.unit || ''}`.trim(),
      formatMoney(item.unit_price, input.currency),
      item.line_discount > 0 ? formatMoney(item.line_discount, input.currency) : '—',
      item.tax_rate > 0 ? `${item.tax_rate}%` : '0%',
      formatMoney(item.line_total, input.currency),
    ]),
    headStyles: {
      fillColor: primaryRgb,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 80;
  let totalsY = finalY + 20;

  // Totals block (right aligned)
  const labelX = pageWidth - 230;
  const valX = pageWidth - margin;

  const drawTotalRow = (label: string, value: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10 : 9);
    doc.text(label, labelX, totalsY);
    doc.text(value, valX, totalsY, { align: 'right' });
    totalsY += 15;
  };

  drawTotalRow('Subtotal:', formatMoney(input.subtotal, input.currency));
  if (input.discountTotal > 0) {
    drawTotalRow('Total Discount:', `-${formatMoney(input.discountTotal, input.currency)}`);
  }
  drawTotalRow('Tax:', formatMoney(input.taxTotal, input.currency));

  doc.setDrawColor(203, 213, 225);
  doc.line(labelX, totalsY - 8, valX, totalsY - 8);
  totalsY += 4;
  drawTotalRow('Grand Total:', formatMoney(input.totalAmount, input.currency), true);

  if (typeof input.amountPaid === 'number' && input.amountPaid > 0) {
    drawTotalRow('Amount Paid:', formatMoney(input.amountPaid, input.currency));
  }
  if (typeof input.amountCredited === 'number' && input.amountCredited > 0) {
    drawTotalRow('Credit Applied:', formatMoney(input.amountCredited, input.currency));
  }
  if (typeof input.balanceDue === 'number') {
    drawTotalRow('Balance Due:', formatMoney(input.balanceDue, input.currency), true);
  }

  // Notes, Payment Instructions & Terms
  let infoY = Math.max(finalY + 20, totalsY + 10);
  const drawBlock = (heading: string, body: string | null | undefined) => {
    if (!body) return;
    if (infoY > 740) {
      doc.addPage();
      infoY = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(heading.toUpperCase(), margin, infoY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    const wrapped = doc.splitTextToSize(body, pageWidth - margin * 2);
    doc.text(wrapped, margin, infoY + 12);
    infoY += 16 + wrapped.length * 11;
  };

  drawBlock('Payment Instructions', input.paymentInstructions);
  drawBlock('Notes', input.notes);
  drawBlock('Terms & Conditions', input.terms);

  if (input.business?.authorized_signature_name) {
    if (infoY > 740) {
      doc.addPage();
      infoY = 60;
    }
    infoY += 14;
    doc.setDrawColor(148, 163, 184);
    doc.line(margin, infoY, margin + 160, infoY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(input.business.authorized_signature_name, margin, infoY + 13);
    if (input.business.authorized_signature_title) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(input.business.authorized_signature_title, margin, infoY + 24);
    }
  }

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      input.footerNote || 'Generated by Mac-Invoice — MacTech Digital',
      margin,
      doc.internal.pageSize.getHeight() - 22
    );
    doc.text(
      `Page ${i} of ${pageCount}`,
      pageWidth - margin,
      doc.internal.pageSize.getHeight() - 22,
      { align: 'right' }
    );
  }

  doc.save(input.filename.endsWith('.pdf') ? input.filename : `${input.filename}.pdf`);
}

export function downloadInvoicePdf(invoice: Invoice, footerNote?: string | null) {
  generateBusinessDocumentPdf({
    title: 'Invoice',
    docNumber: invoice.invoice_number,
    status: invoice.status,
    issueDate: invoice.issue_date,
    secondaryDateLabel: 'Due Date',
    secondaryDate: invoice.due_date,
    currency: invoice.currency,
    templateStyle: invoice.template_style,
    business: invoice.business_snapshot,
    customer: invoice.customer_snapshot ?? invoice.customer ?? null,
    items: invoice.items ?? [],
    subtotal: invoice.subtotal,
    discountTotal: invoice.discount_total,
    taxTotal: invoice.tax_total,
    totalAmount: invoice.total_amount,
    amountPaid: invoice.amount_paid,
    amountCredited: invoice.amount_credited,
    balanceDue: invoice.balance_due,
    paymentInstructions: invoice.payment_instructions,
    terms: invoice.terms,
    notes: invoice.notes,
    footerNote,
    filename: `${invoice.invoice_number}.pdf`,
  });
}

export function downloadQuotationPdf(quotation: Quotation, footerNote?: string | null) {
  generateBusinessDocumentPdf({
    title: 'Quotation',
    docNumber: quotation.quotation_number,
    status: quotation.status,
    issueDate: quotation.issue_date,
    secondaryDateLabel: 'Valid Until',
    secondaryDate: quotation.expiry_date,
    currency: quotation.currency,
    templateStyle: quotation.template_style,
    business: quotation.business_snapshot,
    customer: quotation.customer_snapshot ?? quotation.customer ?? null,
    items: quotation.items ?? [],
    subtotal: quotation.subtotal,
    discountTotal: quotation.discount_total,
    taxTotal: quotation.tax_total,
    totalAmount: quotation.total_amount,
    terms: quotation.terms,
    notes: quotation.notes,
    footerNote,
    filename: `${quotation.quotation_number}.pdf`,
  });
}

export function downloadProformaPdf(proforma: ProformaInvoice, footerNote?: string | null) {
  generateBusinessDocumentPdf({
    title: 'Proforma Invoice',
    subtitle: 'PROFORMA DOCUMENT — NOT A TAX INVOICE',
    docNumber: proforma.proforma_number,
    status: proforma.status,
    issueDate: proforma.issue_date,
    secondaryDateLabel: 'Valid Until',
    secondaryDate: proforma.valid_until,
    currency: proforma.currency,
    business: proforma.business_snapshot,
    customer: proforma.customer_snapshot ?? proforma.customer ?? null,
    items: proforma.items ?? [],
    subtotal: proforma.subtotal,
    discountTotal: proforma.discount_total,
    taxTotal: proforma.tax_total,
    totalAmount: proforma.total_amount,
    paymentInstructions: proforma.payment_instructions,
    terms: proforma.terms,
    notes: proforma.notes,
    footerNote,
    filename: `${proforma.proforma_number}.pdf`,
  });
}

export function downloadReceiptPdf(receipt: Receipt) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  const primaryRgb = hexToRgb(receipt.business_snapshot?.brand_primary_color);

  doc.setFillColor(...primaryRgb);
  doc.rect(0, 0, pageWidth, 96, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(receipt.business_snapshot?.name || 'Mac-Invoice', margin, 42);
  doc.text('OFFICIAL PAYMENT RECEIPT', pageWidth - margin, 42, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Receipt #: ${receipt.receipt_number}`, pageWidth - margin, 60, { align: 'right' });
  doc.text(`Date: ${formatDate(receipt.payment_date)}`, pageWidth - margin, 74, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  autoTable(doc, {
    startY: 125,
    margin: { left: margin, right: margin },
    head: [['Receipt Field', 'Details']],
    body: [
      ['Received From', receipt.customer_snapshot?.company_name || receipt.customer_snapshot?.name || receipt.customer?.name || 'Customer'],
      ['Related Invoice', receipt.invoice?.invoice_number || receipt.invoice_id],
      ['Amount Received', formatMoney(receipt.amount, receipt.currency)],
      ['Payment Method', getPaymentMethodLabel(receipt.payment_method)],
      ['Payment Reference', receipt.payment_reference || 'N/A'],
      ['Payment Date', formatDate(receipt.payment_date)],
    ],
    headStyles: { fillColor: primaryRgb, textColor: [255, 255, 255] },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 160 } },
  });

  doc.save(`${receipt.receipt_number}.pdf`);
}

export function downloadCreditNotePdf(cn: CreditNote) {
  generateBusinessDocumentPdf({
    title: 'Credit Note',
    subtitle: `Applied against Invoice ${cn.invoice?.invoice_number || ''}`,
    docNumber: cn.credit_note_number,
    status: cn.status,
    issueDate: cn.issue_date,
    currency: cn.currency,
    business: cn.business_snapshot,
    customer: cn.customer_snapshot ?? cn.customer ?? null,
    items: (cn.items ?? []).map((it) => ({
      ...it,
      unit: 'unit',
      discount_type: 'none',
      discount_value: 0,
      line_discount: 0,
    })),
    subtotal: cn.subtotal,
    discountTotal: 0,
    taxTotal: cn.tax_total,
    totalAmount: cn.total_amount,
    notes: `Reason: ${cn.reason}${cn.notes ? `\n${cn.notes}` : ''}`,
    filename: `${cn.credit_note_number}.pdf`,
  });
}

export function downloadDeliveryNotePdf(dn: DeliveryNote) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  const primaryRgb = hexToRgb(dn.business_snapshot?.brand_primary_color);

  doc.setFillColor(...primaryRgb);
  doc.rect(0, 0, pageWidth, 92, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(dn.business_snapshot?.name || 'Mac-Invoice', margin, 42);
  doc.text('DELIVERY NOTE', pageWidth - margin, 42, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`# ${dn.delivery_note_number}`, pageWidth - margin, 58, { align: 'right' });
  doc.text(`Delivery Date: ${formatDate(dn.delivery_date)}`, pageWidth - margin, 72, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.text(`Deliver To: ${dn.recipient_name || dn.customer_snapshot?.name || 'Customer'}`, margin, 118);
  doc.text(`Address: ${dn.delivery_address || '—'}`, margin, 134);
  if (dn.invoice?.invoice_number) {
    doc.text(`Related Invoice: ${dn.invoice.invoice_number}`, margin, 150);
  }

  autoTable(doc, {
    startY: 170,
    margin: { left: margin, right: margin },
    head: [['Item Description', 'Quantity', 'Unit']],
    body: (dn.items_json ?? []).map((it) => [it.description, String(it.quantity), it.unit || 'unit']),
    headStyles: { fillColor: primaryRgb, textColor: [255, 255, 255] },
  });

  const endY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 260) + 50;
  doc.line(margin, endY, margin + 170, endY);
  doc.line(pageWidth - margin - 170, endY, pageWidth - margin, endY);
  doc.setFontSize(8.5);
  doc.text('Dispatched By (Signature & Date)', margin, endY + 14);
  doc.text('Received By (Signature & Date)', pageWidth - margin - 170, endY + 14);

  doc.save(`${dn.delivery_note_number}.pdf`);
}
