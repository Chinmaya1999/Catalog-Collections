import React from 'react';
import { amountInWords, calcTotals, fmtDate, inr } from './billUtils';

// Plain, brand-free A4 layout. Printed through #bill-print-area (see BillGeneratorTab print CSS).
const Party = ({ title, p }) => (
  <div className="min-w-0 flex-1">
    <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">{title}</p>
    <p className="text-sm font-bold text-slate-900">{p.name || '—'}</p>
    {p.address && <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600">{p.address}</p>}
    {p.phone && <p className="text-xs text-slate-600">Phone: {p.phone}</p>}
    {p.email && <p className="text-xs text-slate-600">{p.email}</p>}
    {p.gstin && <p className="text-xs font-semibold text-slate-700">GSTIN: {p.gstin}</p>}
  </div>
);

const DocumentPreview = ({ doc }) => {
  const t = calcTotals(doc);
  const isInvoice = doc.type === 'invoice';
  const gst = !!doc.applyGst;
  const title = isInvoice ? (gst ? 'TAX INVOICE' : 'INVOICE') : 'QUOTATION';
  const showDisc = (doc.items || []).some((i) => Number(i.discountPercent) > 0);
  const showHsn = gst && (doc.items || []).some((i) => i.hsn);
  const half = (n) => inr(n / 2);

  return (
    <div id="bill-print-area" className="mx-auto w-full max-w-[794px] bg-white p-8 text-slate-800 shadow-sm ring-1 ring-slate-200 print:p-0 print:shadow-none print:ring-0">
      <div className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="min-w-0">
          <p className="text-xl font-extrabold text-slate-900">{doc.seller?.name || 'Your Business Name'}</p>
          {doc.seller?.address && <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600">{doc.seller.address}</p>}
          <p className="text-xs text-slate-600">
            {[doc.seller?.phone && `Ph: ${doc.seller.phone}`, doc.seller?.email].filter(Boolean).join('  •  ')}
          </p>
          {(doc.seller?.ownedBy || doc.seller?.gstin) && (
            <div className="mt-2 text-xs text-slate-600">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Company Details</p>
              {doc.seller.ownedBy && <p>Owned by: <span className="font-semibold text-slate-800">{doc.seller.ownedBy}</span></p>}
              {doc.seller.gstin && <p>GST Number: <span className="font-semibold text-slate-800">{doc.seller.gstin}</span></p>}
            </div>
          )}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-2xl font-black tracking-wide text-slate-900">{title}</p>
          <table className="ml-auto mt-2 text-xs">
            <tbody>
              <tr><td className="pr-3 text-slate-500">{isInvoice ? 'Invoice No' : 'Quotation No'}</td><td className="font-bold">{doc.number}</td></tr>
              <tr><td className="pr-3 text-slate-500">Date</td><td className="font-semibold">{fmtDate(doc.date)}</td></tr>
              {doc.dueDate && <tr><td className="pr-3 text-slate-500">{isInvoice ? 'Due Date' : 'Valid Until'}</td><td className="font-semibold">{fmtDate(doc.dueDate)}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex gap-6 py-4">
        <Party title={isInvoice ? 'Bill To' : 'Quotation For'} p={doc.customer || {}} />
      </div>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="bg-slate-900 text-white">
            <th className="w-8 px-2 py-2 text-left">#</th>
            <th className="px-2 py-2 text-left">Item</th>
            {showHsn && <th className="px-2 py-2 text-left">HSN</th>}
            <th className="px-2 py-2 text-right">Qty</th>
            <th className="px-2 py-2 text-right">Rate</th>
            {showDisc && <th className="px-2 py-2 text-right">Disc%</th>}
            {gst && <th className="px-2 py-2 text-right">GST%</th>}
            <th className="px-2 py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {(doc.items || []).map((it, i) => (
            <tr key={i} className="border-b border-slate-200 align-top" style={{ breakInside: 'avoid' }}>
              <td className="px-2 py-2 text-slate-500">{i + 1}</td>
              <td className="px-2 py-2">
                <p className="font-semibold text-slate-900">{it.description}</p>
                {it.details && <p className="whitespace-pre-line text-[11px] text-slate-500">{it.details}</p>}
              </td>
              {showHsn && <td className="px-2 py-2">{it.hsn}</td>}
              <td className="whitespace-nowrap px-2 py-2 text-right">{Number(it.quantity) || 0} {it.unit}</td>
              <td className="px-2 py-2 text-right">{inr(it.rate)}</td>
              {showDisc && <td className="px-2 py-2 text-right">{Number(it.discountPercent) || 0}</td>}
              {gst && <td className="px-2 py-2 text-right">{Number(it.gstPercent) || 0}</td>}
              <td className="px-2 py-2 text-right font-semibold">{inr(t.lines[i]?.net)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:justify-between" style={{ breakInside: 'avoid' }}>
        <div className="min-w-0 flex-1 text-xs">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Amount in words</p>
          <p className="mt-1 font-semibold text-slate-800">{amountInWords(t.total)}</p>
          {doc.bank && (
            <>
              <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">Payment details</p>
              <p className="mt-1 whitespace-pre-line text-slate-700">{doc.bank}</p>
            </>
          )}
        </div>
        <table className="w-full text-xs sm:w-64">
          <tbody>
            <tr><td className="py-1 text-slate-500">Subtotal</td><td className="py-1 text-right">{inr(t.subtotal)}</td></tr>
            {gst && Object.entries(t.taxByRate).sort((a, b) => a[0] - b[0]).map(([rate, amt]) =>
              doc.interState ? (
                <tr key={rate}><td className="py-1 text-slate-500">IGST @ {rate}%</td><td className="py-1 text-right">{inr(amt)}</td></tr>
              ) : (
                <React.Fragment key={rate}>
                  <tr><td className="py-1 text-slate-500">CGST @ {rate / 2}%</td><td className="py-1 text-right">{half(amt)}</td></tr>
                  <tr><td className="py-1 text-slate-500">SGST @ {rate / 2}%</td><td className="py-1 text-right">{half(amt)}</td></tr>
                </React.Fragment>
              )
            )}
            {t.shipping > 0 && <tr><td className="py-1 text-slate-500">Shipping / Other</td><td className="py-1 text-right">{inr(t.shipping)}</td></tr>}
            {t.extraDiscount > 0 && <tr><td className="py-1 text-slate-500">Discount</td><td className="py-1 text-right">− {inr(t.extraDiscount)}</td></tr>}
            <tr className="border-t-2 border-slate-900"><td className="py-2 text-sm font-extrabold">Total</td><td className="py-2 text-right text-sm font-extrabold">₹ {inr(t.total)}</td></tr>
            {isInvoice && t.paid > 0 && (
              <>
                <tr><td className="py-1 text-slate-500">Paid</td><td className="py-1 text-right">₹ {inr(t.paid)}</td></tr>
                <tr><td className="py-1 font-bold">Balance Due</td><td className="py-1 text-right font-bold">₹ {inr(t.balance)}</td></tr>
              </>
            )}
          </tbody>
        </table>
      </div>

      {(doc.notes || doc.terms) && (
        <div className="mt-6 grid gap-4 border-t border-slate-200 pt-4 text-xs sm:grid-cols-2" style={{ breakInside: 'avoid' }}>
          {doc.notes && <div><p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Notes</p><p className="whitespace-pre-line text-slate-600">{doc.notes}</p></div>}
          {doc.terms && <div><p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">Terms &amp; Conditions</p><p className="whitespace-pre-line text-slate-600">{doc.terms}</p></div>}
        </div>
      )}

      <div className="mt-12 flex items-end justify-between text-xs text-slate-500" style={{ breakInside: 'avoid' }}>
        <p>{isInvoice ? 'Thank you for your business.' : 'We look forward to working with you.'}</p>
        <div className="w-56 text-center">
          <img src="/images/stamp.png" alt="Company stamp" onError={(e) => { e.currentTarget.style.display = 'none'; }} className="mx-auto mb-1 h-[72px] w-auto max-w-full object-contain" />
          <div className="border-t border-slate-400 pt-1">Authorised Signatory</div>
        </div>
      </div>
    </div>
  );
};

export default DocumentPreview;
