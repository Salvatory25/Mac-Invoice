import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import { formatMoney } from '@/lib/money';
import { formatDate, getPaymentMethodLabel } from '@/lib/utils';
import { normalizeTemplateStyle } from '@/lib/templates';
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

/**
 * Captures the exact rendered DocumentPreview DOM element at high DPI (2.5x)
 * and saves it as a multi-page A4 PDF so the downloaded PDF matches the
 * workspace design 100% pixel-for-pixel.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  filename: string
): Promise<void> {
  // Wait for any images inside the preview (e.g. uploaded business logo) to finish loading
  const images = Array.from(element.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            })
    )
  );

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;

  const captureWidth = 900;
  // Match exact A4 usable aspect ratio so a 1-page invoice fills the full A4 sheet
  // and pins its footer cleanly to the bottom without spilling onto a blank 2nd page.
  const exactA4MinHeight = Math.floor((captureWidth * usableHeight) / usableWidth) - 2;

  const captureId = `pdf-capture-${Date.now()}`;
  element.setAttribute('data-pdf-capture', captureId);

  let canvas: HTMLCanvasElement;
  try {
    canvas = await html2canvas(element, {
      scale: 2.5,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: 1120,
      onclone: (clonedDoc) => {
        const target = clonedDoc.querySelector(
          `[data-pdf-capture="${captureId}"]`
        ) as HTMLElement | null;
        if (target) {
          target.style.width = `${captureWidth}px`;
          target.style.minWidth = `${captureWidth}px`;
          target.style.maxWidth = `${captureWidth}px`;
          target.style.minHeight = `${exactA4MinHeight}px`;
          target.style.boxSizing = 'border-box';
          target.style.margin = '0';
          target.style.borderRadius = '0';
          target.style.boxShadow = 'none';
          const sheet = target.querySelector<HTMLElement>('.print-container');
          if (sheet) {
            sheet.style.minHeight = `${exactA4MinHeight}px`;
            sheet.style.borderRadius = '0';
            sheet.style.boxShadow = 'none';
          }
          target.querySelectorAll<HTMLElement>('.overflow-x-auto').forEach((el) => {
            el.style.overflow = 'visible';
          });
        }
      },
    });
  } finally {
    element.removeAttribute('data-pdf-capture');
  }

  const imgData = canvas.toDataURL('image/png', 1.0);
  const imgHeight = (canvas.height * usableWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = margin;

  pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight, undefined, 'FAST');
  heightLeft -= usableHeight;

  while (heightLeft > 8) {
    position = heightLeft - imgHeight + margin;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight, undefined, 'FAST');
    heightLeft -= usableHeight;
  }

  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

type Rgb = [number, number, number];

const TEMPLATE_PALETTES: Record<string, { primary: Rgb; accent: Rgb; headerBg: Rgb; headerText: Rgb }> = {
  royal_violet: {
    primary: [91, 80, 150],
    accent: [91, 80, 150],
    headerBg: [255, 255, 255],
    headerText: [91, 80, 150],
  },
  charcoal_gold: {
    primary: [61, 61, 61],
    accent: [245, 197, 24],
    headerBg: [61, 61, 61],
    headerText: [255, 255, 255],
  },
  corporate_navy: {
    primary: [28, 65, 104],
    accent: [44, 106, 160],
    headerBg: [255, 255, 255],
    headerText: [28, 65, 104],
  },
  geometric_amber: {
    primary: [80, 74, 147],
    accent: [245, 184, 46],
    headerBg: [255, 255, 255],
    headerText: [80, 74, 147],
  },
  cobalt_yellow: {
    primary: [74, 98, 168],
    accent: [242, 207, 87],
    headerBg: [74, 98, 168],
    headerText: [255, 255, 255],
  },
  obsidian_lime: {
    primary: [7, 10, 6],
    accent: [163, 217, 41],
    headerBg: [7, 10, 6],
    headerText: [255, 255, 255],
  },
  emerald_executive: {
    primary: [6, 78, 59],
    accent: [217, 119, 6],
    headerBg: [6, 78, 59],
    headerText: [255, 255, 255],
  },
  minimal_slate: {
    primary: [15, 23, 42],
    accent: [51, 65, 85],
    headerBg: [255, 255, 255],
    headerText: [15, 23, 42],
  },
};

async function loadImageAsDataUrl(url?: string | null): Promise<{ dataUrl: string; format: 'PNG' | 'JPEG' } | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    const format: 'PNG' | 'JPEG' = blob.type.includes('png') ? 'PNG' : 'JPEG';
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return { dataUrl, format };
  } catch {
    return null;
  }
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
    logo_url?: string | null;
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

export async function generateBusinessDocumentPdf(input: GenericDocPdfInput): Promise<void> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const style = normalizeTemplateStyle(input.templateStyle);
  const palette = TEMPLATE_PALETTES[style] ?? TEMPLATE_PALETTES.royal_violet;

  const leftMargin = style === 'geometric_amber' ? 54 : style === 'corporate_navy' ? 48 : 42;
  const rightMargin = 42;

  const logoImg = await loadImageAsDataUrl(input.business?.logo_url);

  // Decorative template frames & headers
  if (style === 'charcoal_gold') {
    doc.setFillColor(...palette.headerBg);
    doc.rect(0, 0, pageWidth, 108, 'F');
    doc.setFillColor(...palette.accent);
    doc.rect(0, 108, pageWidth, 5, 'F');
  } else if (style === 'cobalt_yellow') {
    doc.setFillColor(...palette.primary);
    doc.rect(0, 0, pageWidth, 128, 'F');
    doc.setFillColor(...palette.primary);
    doc.rect(0, pageHeight - 36, pageWidth, 36, 'F');
  } else if (style === 'corporate_navy') {
    doc.setFillColor(...palette.primary);
    doc.rect(0, 0, 16, pageHeight, 'F');
  } else if (style === 'geometric_amber') {
    for (let i = 0; i < 12; i++) {
      const stripY = i * (pageHeight / 12);
      doc.setFillColor(...(i % 2 === 0 ? palette.accent : palette.primary));
      doc.rect(0, stripY, 26, pageHeight / 12, 'F');
    }
    doc.setFillColor(...palette.accent);
    doc.rect(leftMargin, 96, (pageWidth - leftMargin - rightMargin) * 0.65, 3, 'F');
    doc.setFillColor(...palette.primary);
    doc.rect(
      leftMargin + (pageWidth - leftMargin - rightMargin) * 0.65,
      96,
      (pageWidth - leftMargin - rightMargin) * 0.35,
      3,
      'F'
    );
  }

  const isDarkHeader = style === 'charcoal_gold' || style === 'cobalt_yellow';

  // Render Business Logo if uploaded
  let textStartX = leftMargin;
  if (logoImg) {
    try {
      if (isDarkHeader) {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(leftMargin, 24, 52, 52, 4, 4, 'F');
        doc.addImage(logoImg.dataUrl, logoImg.format, leftMargin + 4, 28, 44, 44);
      } else {
        doc.addImage(logoImg.dataUrl, logoImg.format, leftMargin, 24, 48, 48);
      }
      textStartX = leftMargin + 60;
    } catch {
      textStartX = leftMargin;
    }
  }

  // Business Name & Metadata
  doc.setTextColor(...(isDarkHeader ? ([255, 255, 255] as Rgb) : ([15, 23, 42] as Rgb)));
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  if (style === 'charcoal_gold') {
    doc.setTextColor(...palette.accent);
  }
  doc.text(input.business?.name || 'Mac-Invoice Business', textStartX, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...(isDarkHeader ? ([226, 232, 240] as Rgb) : ([71, 85, 105] as Rgb)));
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
    doc.text(line, textStartX, 56 + idx * 12);
  });

  // Document Title & Number (Right)
  if (style === 'cobalt_yellow') {
    doc.setFillColor(...palette.accent);
    doc.rect(pageWidth - rightMargin - 130, 26, 130, 24, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(input.title.toUpperCase(), pageWidth - rightMargin - 65, 42, { align: 'center' });
    doc.setTextColor(255, 255, 255);
  } else {
    doc.setTextColor(...palette.headerText);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text(input.title.toUpperCase(), pageWidth - rightMargin, 44, { align: 'right' });
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...(isDarkHeader ? ([241, 245, 249] as Rgb) : ([51, 65, 85] as Rgb)));
  doc.text(`# ${input.docNumber}`, pageWidth - rightMargin, 62, { align: 'right' });
  if (input.subtitle) {
    doc.setFontSize(8);
    doc.text(input.subtitle, pageWidth - rightMargin, 75, { align: 'right' });
  }
  doc.setFontSize(8.5);
  doc.text(`Status: ${input.status.replace(/_/g, ' ').toUpperCase()}`, pageWidth - rightMargin, 88, {
    align: 'right',
  });

  // Bill To + Dates
  doc.setTextColor(15, 23, 42);
  let y = isDarkHeader ? 148 : 124;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('BILL TO', leftMargin, y);
  doc.text('DOCUMENT DETAILS', pageWidth - 210, y);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  const custTitle = input.customer?.company_name || input.customer?.name || 'Customer';
  doc.text(custTitle, leftMargin, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const custLines = [
    input.customer?.company_name && input.customer?.name ? `Attn: ${input.customer.name}` : '',
    [input.customer?.address, input.customer?.city, input.customer?.country].filter(Boolean).join(', '),
    [input.customer?.email, input.customer?.phone].filter(Boolean).join(' | '),
    input.customer?.tax_id ? `Tax ID / TIN: ${input.customer.tax_id}` : '',
  ].filter(Boolean);
  custLines.forEach((line, idx) => {
    doc.text(line, leftMargin, y + 30 + idx * 12);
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
    doc.text(val, pageWidth - rightMargin, y + 16 + idx * 14, { align: 'right' });
  });

  y = y + Math.max(custLines.length * 12 + 38, metaRows.length * 14 + 34);

  const tableHeadFill: Rgb =
    style === 'charcoal_gold' || style === 'cobalt_yellow' ? palette.accent : palette.primary;
  const tableHeadText: Rgb =
    style === 'charcoal_gold' || style === 'cobalt_yellow' ? [15, 23, 42] : [255, 255, 255];

  autoTable(doc, {
    startY: y,
    margin: { left: leftMargin, right: rightMargin },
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
      fillColor: tableHeadFill,
      textColor: tableHeadText,
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5:
        style === 'corporate_navy'
          ? { halign: 'right', fontStyle: 'bold', fillColor: palette.accent, textColor: [255, 255, 255] }
          : { halign: 'right', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 80;
  let totalsY = finalY + 20;

  const labelX = pageWidth - 230;
  const valX = pageWidth - rightMargin;

  const drawTotalRow = (label: string, value: string, bold = false) => {
    doc.setTextColor(30, 41, 59);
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
  if (typeof input.amountPaid === 'number' && input.amountPaid > 0) {
    drawTotalRow('Amount Paid:', `-${formatMoney(input.amountPaid, input.currency)}`);
  }
  if (typeof input.amountCredited === 'number' && input.amountCredited > 0) {
    drawTotalRow('Credit Applied:', `-${formatMoney(input.amountCredited, input.currency)}`);
  }

  // Highlighted Grand Total / Balance Due Box
  const grandBalance = input.balanceDue ?? input.totalAmount;
  const boxFill = style === 'charcoal_gold' || style === 'cobalt_yellow' ? palette.accent : palette.primary;
  const boxText: Rgb =
    style === 'charcoal_gold' || style === 'cobalt_yellow' ? [15, 23, 42] : [255, 255, 255];
  doc.setFillColor(...boxFill);
  doc.roundedRect(labelX - 8, totalsY - 11, valX - labelX + 12, 24, 3, 3, 'F');
  doc.setTextColor(...boxText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(typeof input.balanceDue === 'number' ? 'TOTAL DUE:' : 'GRAND TOTAL:', labelX, totalsY + 4);
  doc.text(formatMoney(grandBalance, input.currency), valX - 4, totalsY + 4, { align: 'right' });
  totalsY += 28;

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
    doc.setTextColor(...palette.primary);
    doc.text(heading.toUpperCase(), leftMargin, infoY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    const wrapped = doc.splitTextToSize(body, pageWidth - leftMargin - rightMargin);
    doc.text(wrapped, leftMargin, infoY + 12);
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
    doc.line(leftMargin, infoY, leftMargin + 160, infoY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(input.business.authorized_signature_name, leftMargin, infoY + 13);
    if (input.business.authorized_signature_title) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(input.business.authorized_signature_title, leftMargin, infoY + 24);
    }
  }

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(...(style === 'cobalt_yellow' ? ([255, 255, 255] as Rgb) : ([148, 163, 184] as Rgb)));
    doc.text(
      input.footerNote || 'Thank you for your business — Generated by Mac-Invoice (MacTech Digital)',
      leftMargin,
      pageHeight - 16
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - rightMargin, pageHeight - 16, { align: 'right' });
  }

  doc.save(input.filename.endsWith('.pdf') ? input.filename : `${input.filename}.pdf`);
}

export function downloadInvoicePdf(invoice: Invoice, footerNote?: string | null) {
  return generateBusinessDocumentPdf({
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
  return generateBusinessDocumentPdf({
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
  return generateBusinessDocumentPdf({
    title: 'Proforma Invoice',
    subtitle: 'PROFORMA DOCUMENT — NOT A TAX INVOICE',
    docNumber: proforma.proforma_number,
    status: proforma.status,
    issueDate: proforma.issue_date,
    secondaryDateLabel: 'Valid Until',
    secondaryDate: proforma.valid_until,
    currency: proforma.currency,
    templateStyle: proforma.template_style,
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

export async function downloadReceiptPdf(receipt: Receipt) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  const primaryRgb: Rgb = [91, 80, 150];
  const logoImg = await loadImageAsDataUrl(receipt.business_snapshot?.logo_url);

  doc.setFillColor(...primaryRgb);
  doc.rect(0, 0, pageWidth, 96, 'F');

  let textX = margin;
  if (logoImg) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, 22, 50, 50, 4, 4, 'F');
      doc.addImage(logoImg.dataUrl, logoImg.format, margin + 4, 26, 42, 42);
      textX = margin + 62;
    } catch {
      textX = margin;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(receipt.business_snapshot?.name || 'Mac-Invoice', textX, 46);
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
  return generateBusinessDocumentPdf({
    title: 'Credit Note',
    subtitle: `Applied against Invoice ${cn.invoice?.invoice_number || ''}`,
    docNumber: cn.credit_note_number,
    status: cn.status,
    issueDate: cn.issue_date,
    currency: cn.currency,
    templateStyle: 'royal_violet',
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

export async function downloadDeliveryNotePdf(dn: DeliveryNote) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  const primaryRgb: Rgb = [28, 65, 104];
  const logoImg = await loadImageAsDataUrl(dn.business_snapshot?.logo_url);

  doc.setFillColor(...primaryRgb);
  doc.rect(0, 0, pageWidth, 92, 'F');

  let textX = margin;
  if (logoImg) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, 20, 48, 48, 4, 4, 'F');
      doc.addImage(logoImg.dataUrl, logoImg.format, margin + 4, 24, 40, 40);
      textX = margin + 58;
    } catch {
      textX = margin;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(dn.business_snapshot?.name || 'Mac-Invoice', textX, 46);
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
