export const inr = (n) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);

export const fmtDate = (d) => {
  if (!d) return '';
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? '' : x.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const toInputDate = (d) => {
  const x = d ? new Date(d) : new Date();
  if (Number.isNaN(x.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
};

// Mirrors server-side computeTotals, plus GST split for display
export const calcTotals = (doc) => {
  let subtotal = 0;
  const taxByRate = {};
  const lines = (doc.items || []).map((it) => {
    const gross = (Number(it.quantity) || 0) * (Number(it.rate) || 0);
    const net = gross * (1 - (Number(it.discountPercent) || 0) / 100);
    const tax = doc.applyGst ? net * (Number(it.gstPercent) || 0) / 100 : 0;
    subtotal += net;
    if (tax) taxByRate[it.gstPercent] = (taxByRate[it.gstPercent] || 0) + tax;
    return { net, tax, amount: net + tax };
  });
  const taxTotal = Object.values(taxByRate).reduce((a, b) => a + b, 0);
  const shipping = Number(doc.shipping) || 0;
  const extraDiscount = Number(doc.extraDiscount) || 0;
  const exact = Math.max(0, subtotal + taxTotal + shipping - extraDiscount);
  const total = Math.round(exact * 100) / 100;
  const paid = Number(doc.amountPaid) || 0;
  return { lines, subtotal, taxByRate, taxTotal, shipping, extraDiscount, total, paid, balance: Math.max(0, total - paid) };
};

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const below100 = (n) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`);
const below1000 = (n) =>
  `${n >= 100 ? ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : ''}${below100(n % 100)}`;

export const amountInWords = (value) => {
  const total = Math.round((Number(value) || 0) * 100);
  let rupees = Math.floor(total / 100);
  const paise = total % 100;
  if (!rupees && !paise) return 'Zero Rupees Only';
  const parts = [];
  const crore = Math.floor(rupees / 10000000); rupees %= 10000000;
  const lakh = Math.floor(rupees / 100000); rupees %= 100000;
  const thousand = Math.floor(rupees / 1000); rupees %= 1000;
  if (crore) parts.push(`${below1000(crore)} Crore`);
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  if (rupees) parts.push(below1000(rupees));
  let out = parts.length ? `${parts.join(' ')} Rupees` : '';
  if (paise) out += `${out ? ' and ' : ''}${below100(paise)} Paise`;
  return `${out} Only`;
};

export const STATUS_STYLES = {
  draft: 'bg-slate-100 text-slate-600',
  sent: 'bg-blue-50 text-blue-700',
  paid: 'bg-emerald-50 text-emerald-700',
  partial: 'bg-amber-50 text-amber-700',
  overdue: 'bg-rose-50 text-rose-700',
  accepted: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-rose-50 text-rose-700',
  cancelled: 'bg-slate-100 text-slate-500'
};

export const STATUS_OPTIONS = {
  invoice: ['draft', 'sent', 'partial', 'paid', 'overdue', 'cancelled'],
  quotation: ['draft', 'sent', 'accepted', 'rejected', 'cancelled']
};
