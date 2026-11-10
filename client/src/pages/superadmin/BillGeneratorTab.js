import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Printer, Edit, Copy, Eye, ArrowLeft, Loader2, Search, FileText, Receipt } from 'lucide-react';
import { API_ENDPOINTS } from '../../config/api';
import DocumentPreview from './billing/DocumentPreview';
import { STATUS_OPTIONS, STATUS_STYLES, calcTotals, fmtDate, inr, toInputDate } from './billing/billUtils';

const authHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('adminToken')}` });

const EMPTY_ITEM = { description: '', details: '', hsn: '', quantity: 1, unit: 'pcs', rate: 0, discountPercent: 0, gstPercent: 18 };

const DEFAULT_SELLER = {
  name: 'Adihuman Innovation Studio',
  address: 'Shop No. 8, Shri Balaji, KKR Complex, 1st Floor,\nOpposite SCT College, Kaggadasapura, Bangalore - 560075',
  ownedBy: 'UUO Innovation Private Limited',
  phone: '+91 82968 10381',
  email: 'contact@adihuman.com',
  gstin: '29AACCU4243J1Z4'
};

const DEFAULT_PAYMENT = 'Pay via UPI (Google Pay / PhonePe / Paytm / BHIM)\nName: Pradipta Sahoo\nUPI ID: pradipta.sahoo-5@okhdfcbank\nMobile: 9035730733';

const newDoc = (type, number) => {
  const d = new Date();
  const due = new Date(d); due.setDate(due.getDate() + (type === 'invoice' ? 15 : 30));
  return {
    type, number, date: toInputDate(d), dueDate: toInputDate(due), status: 'draft',
    seller: { ...DEFAULT_SELLER },
    customer: { name: '', address: '', phone: '', email: '', gstin: '' },
    items: [{ ...EMPTY_ITEM }], applyGst: false, interState: false, shipping: 0, extraDiscount: 0, amountPaid: 0,
    notes: '', terms: type === 'invoice' ? 'Payment due within 15 days of invoice date.' : 'Prices valid for 30 days. Delivery subject to stock availability.',
    bank: DEFAULT_PAYMENT
  };
};

const inputCls = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100';
const labelCls = 'mb-1 block text-xs font-semibold text-slate-500';

const Field = ({ label, children, className = '' }) => (
  <label className={className}><span className={labelCls}>{label}</span>{children}</label>
);

const BillGeneratorTab = () => {
  const [type, setType] = useState('invoice');
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('list'); // list | edit | view
  const [doc, setDoc] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [pane, setPane] = useState('form'); // form | preview (edit screen)

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_ENDPOINTS.billing}/documents?type=${type}`, { headers: authHeaders() });
      if (res.ok) setDocs(await res.json());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }, [type]);

  useEffect(() => { fetchDocs(); }, [fetchDocs]);

  const startNew = async () => {
    setError('');
    let number = '';
    try {
      const res = await fetch(`${API_ENDPOINTS.billing}/documents/next-number?type=${type}`, { headers: authHeaders() });
      if (res.ok) number = (await res.json()).number;
    } catch (e) { /* server assigns one on save */ }
    setDoc(newDoc(type, number)); setEditingId(null); setMode('edit');
  };

  const openDoc = (d, m) => {
    setDoc({
      ...d,
      date: toInputDate(d.date), dueDate: d.dueDate ? toInputDate(d.dueDate) : '',
      seller: { ...DEFAULT_SELLER, ...d.seller },
      customer: { name: '', address: '', phone: '', email: '', gstin: '', ...d.customer }
    });
    setEditingId(d._id); setError(''); setMode(m);
  };

  const duplicate = async (d) => {
    await startNew();
    setDoc((prev) => ({ ...prev, ...d, _id: undefined, number: prev.number, status: 'draft', amountPaid: 0, date: toInputDate(), dueDate: prev.dueDate }));
    setEditingId(null);
  };

  const convertToInvoice = async (d) => {
    let number = '';
    try {
      const res = await fetch(`${API_ENDPOINTS.billing}/documents/next-number?type=invoice`, { headers: authHeaders() });
      if (res.ok) number = (await res.json()).number;
    } catch (e) { /* ignore */ }
    const base = newDoc('invoice', number);
    setType('invoice');
    setDoc({ ...base, seller: { ...base.seller, ...d.seller }, customer: d.customer, items: d.items, applyGst: d.applyGst, interState: d.interState, shipping: d.shipping, extraDiscount: d.extraDiscount, bank: d.bank || base.bank, notes: d.notes });
    setEditingId(null); setMode('edit');
  };

  const save = async () => {
    setError('');
    if (!doc.customer.name.trim()) return setError('Customer name is required');
    if (!doc.items.some((i) => i.description.trim())) return setError('Add at least one item with a description');
    setSaving(true);
    try {
      const url = editingId ? `${API_ENDPOINTS.billing}/documents/${editingId}` : `${API_ENDPOINTS.billing}/documents`;
      const res = await fetch(url, { method: editingId ? 'PUT' : 'POST', headers: authHeaders(), body: JSON.stringify(doc) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Save failed');
      await fetchDocs();
      openDoc(data, 'view');
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };

  const remove = async (d) => {
    if (!window.confirm(`Delete ${d.number}? This cannot be undone.`)) return;
    await fetch(`${API_ENDPOINTS.billing}/documents/${d._id}`, { method: 'DELETE', headers: authHeaders() });
    fetchDocs();
  };

  const changeStatus = async (d, status) => {
    const res = await fetch(`${API_ENDPOINTS.billing}/documents/${d._id}/status`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ status }) });
    if (res.ok) {
      const updated = await res.json();
      setDocs((list) => list.map((x) => (x._id === updated._id ? updated : x)));
      if (mode === 'view') setDoc((p) => ({ ...p, status: updated.status, amountPaid: updated.amountPaid }));
    }
  };

  const setField = (k, v) => setDoc((p) => ({ ...p, [k]: v }));
  const setParty = (who, k, v) => setDoc((p) => ({ ...p, [who]: { ...p[who], [k]: v } }));
  const setItem = (i, k, v) => setDoc((p) => ({ ...p, items: p.items.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)) }));
  const totals = useMemo(() => (doc ? calcTotals(doc) : null), [doc]);

  const filtered = docs.filter((d) => {
    const q = query.trim().toLowerCase();
    return !q || d.number.toLowerCase().includes(q) || (d.customer?.name || '').toLowerCase().includes(q);
  });
  const sum = (arr) => arr.reduce((a, d) => a + d.total, 0);
  const label = type === 'invoice' ? 'Invoice' : 'Quotation';

  // ---------------- list ----------------
  if (mode === 'list') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {['invoice', 'quotation'].map((t) => (
              <button key={t} type="button" onClick={() => setType(t)}
                className={`rounded-lg px-4 py-2 text-sm font-bold capitalize transition ${type === t ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
                {t}s
              </button>
            ))}
          </div>
          <button type="button" onClick={startNew} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800">
            <Plus size={16} /> New {label}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            [`Total ${label.toLowerCase()}s`, docs.length],
            ['Total value', `₹ ${inr(sum(docs.filter((d) => d.status !== 'cancelled')))}`],
            type === 'invoice'
              ? ['Outstanding', `₹ ${inr(docs.filter((d) => d.status !== 'cancelled' && d.status !== 'draft').reduce((a, d) => a + Math.max(0, d.total - (d.status === 'paid' ? d.total : d.amountPaid)), 0))}`]
              : ['Accepted value', `₹ ${inr(sum(docs.filter((d) => d.status === 'accepted')))}`]
          ].map(([l, v]) => (
            <div key={l} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">{l}</p>
              <p className="mt-1 text-xl font-extrabold text-slate-950">{v}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
            <Search size={16} className="text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search by number or customer`} className="w-full bg-transparent text-sm outline-none" />
          </div>
          {loading ? (
            <div className="flex justify-center py-16"><Loader2 className="animate-spin text-slate-400" /></div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              <FileText className="mx-auto mb-2 text-slate-300" size={32} />
              No {label.toLowerCase()}s yet. Click “New {label}” to create one.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-4 py-3">Number</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Date</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
                </thead>
                <tbody>
                  {filtered.map((d) => (
                    <tr key={d._id} className="border-t border-slate-100 hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-bold text-slate-900">{d.number}</td>
                      <td className="px-4 py-3">{d.customer?.name}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{fmtDate(d.date)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">₹ {inr(d.total)}</td>
                      <td className="px-4 py-3">
                        <select value={d.status} onChange={(e) => changeStatus(d, e.target.value)}
                          className={`rounded-full border-0 px-2.5 py-1 text-xs font-bold capitalize outline-none ${STATUS_STYLES[d.status]}`}>
                          {STATUS_OPTIONS[type].map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button type="button" title="View / print" onClick={() => openDoc(d, 'view')} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><Eye size={16} /></button>
                        <button type="button" title="Edit" onClick={() => openDoc(d, 'edit')} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><Edit size={16} /></button>
                        <button type="button" title="Duplicate" onClick={() => duplicate(d)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><Copy size={16} /></button>
                        <button type="button" title="Delete" onClick={() => remove(d)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  const Back = () => (
    <button type="button" onClick={() => { setMode('list'); fetchDocs(); }} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-950">
      <ArrowLeft size={16} /> Back to {docs.length ? `${doc.type}s` : 'list'}
    </button>
  );

  // ---------------- view / print ----------------
  if (mode === 'view') {
    return (
      <div className="space-y-4">
        <style>{`@media print { body * { visibility: hidden !important; } #bill-print-area, #bill-print-area * { visibility: visible !important; } #bill-print-area { position: absolute; left: 0; top: 0; width: 100%; } @page { size: A4; margin: 14mm; } }`}</style>
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Back />
          <div className="flex flex-wrap gap-2">
            {doc.type === 'quotation' && (
              <button type="button" onClick={() => convertToInvoice(doc)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"><Receipt size={16} /> Convert to Invoice</button>
            )}
            <button type="button" onClick={() => setMode('edit')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"><Edit size={16} /> Edit</button>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"><Printer size={16} /> Print / Save PDF</button>
          </div>
        </div>
        <DocumentPreview doc={doc} />
      </div>
    );
  }

  // ---------------- edit ----------------
  return (
    <div className="space-y-5">
      <style>{`@media print { body * { visibility: hidden !important; } #bill-print-area, #bill-print-area * { visibility: visible !important; } #bill-print-area { position: absolute; left: 0; top: 0; width: 100%; } @page { size: A4; margin: 14mm; } }`}</style>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Back />
        <div className="flex gap-2">
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"><Printer size={16} /> Print</button>
          <button type="button" disabled={saving} onClick={save} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60">
            {saving && <Loader2 size={16} className="animate-spin" />} Save {doc.type}
          </button>
        </div>
      </div>
      {error && <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</div>}

      <div className="inline-flex rounded-xl bg-slate-100 p-1 print:hidden">
        {[['form', 'Edit details'], ['preview', 'Preview']].map(([id, text]) => (
          <button key={id} type="button" onClick={() => setPane(id)}
            className={`rounded-lg px-5 py-2 text-sm font-bold transition ${pane === id ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
            {text}{id === 'preview' && <span className="ml-2 text-xs font-semibold text-slate-400">₹ {inr(totals.total)}</span>}
          </button>
        ))}
      </div>

      <div className="mx-auto w-full max-w-5xl">
        <div className={`space-y-5 ${pane === 'form' ? '' : 'hidden'}`}>
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900">{doc.type === 'invoice' ? 'Invoice' : 'Quotation'} details</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Number"><input className={inputCls} value={doc.number} onChange={(e) => setField('number', e.target.value)} /></Field>
              <Field label="Date"><input type="date" className={inputCls} value={doc.date} onChange={(e) => setField('date', e.target.value)} /></Field>
              <Field label={doc.type === 'invoice' ? 'Due date' : 'Valid until'}><input type="date" className={inputCls} value={doc.dueDate} onChange={(e) => setField('dueDate', e.target.value)} /></Field>
            </div>
          </section>

          <section className="grid gap-5 sm:grid-cols-2">
            {[['seller', 'From (your business)'], ['customer', 'Customer']].map(([who, title]) => (
              <div key={who} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <h3 className="mb-3 text-sm font-extrabold text-slate-900">{title}</h3>
                <div className="space-y-3">
                  <Field label="Name"><input className={inputCls} value={doc[who].name} onChange={(e) => setParty(who, 'name', e.target.value)} /></Field>
                  <Field label="Address"><textarea rows={2} className={inputCls} value={doc[who].address} onChange={(e) => setParty(who, 'address', e.target.value)} /></Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Phone"><input className={inputCls} value={doc[who].phone} onChange={(e) => setParty(who, 'phone', e.target.value)} /></Field>
                    <Field label="Email"><input className={inputCls} value={doc[who].email} onChange={(e) => setParty(who, 'email', e.target.value)} /></Field>
                  </div>
                  {who === 'seller' && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                      <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">Company details</p>
                      <div className="space-y-3">
                        <Field label="Owned by"><input className={inputCls} value={doc.seller.ownedBy || ''} onChange={(e) => setParty('seller', 'ownedBy', e.target.value)} /></Field>
                        <Field label="GST number"><input className={inputCls} value={doc.seller.gstin} onChange={(e) => setParty('seller', 'gstin', e.target.value.toUpperCase())} /></Field>
                      </div>
                    </div>
                  )}
                  {who === 'customer' && <Field label="GST number (optional)"><input className={inputCls} value={doc.customer.gstin} onChange={(e) => setParty('customer', 'gstin', e.target.value.toUpperCase())} /></Field>}
                </div>
              </div>
            ))}
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-extrabold text-slate-900">Items</h3>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input type="checkbox" checked={doc.applyGst} onChange={(e) => setField('applyGst', e.target.checked)} /> Charge GST
                </label>
                {doc.applyGst && (
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                    <input type="checkbox" checked={doc.interState} onChange={(e) => setField('interState', e.target.checked)} /> Inter-state (IGST)
                  </label>
                )}
              </div>
            </div>
            <div className="space-y-3">
              {doc.items.map((it, i) => (
                <div key={i} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                    <input className={inputCls} placeholder="Item / product name" value={it.description} onChange={(e) => setItem(i, 'description', e.target.value)} />
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span className="text-sm font-bold text-slate-900">₹ {inr(totals.lines[i]?.net)}</span>
                      <button type="button" disabled={doc.items.length === 1} onClick={() => setField('items', doc.items.filter((_, x) => x !== i))} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 disabled:opacity-30"><Trash2 size={16} /></button>
                    </div>
                  </div>
                  <input className={`${inputCls} mt-2`} placeholder="Details (size, model, SKU…) – optional" value={it.details} onChange={(e) => setItem(i, 'details', e.target.value)} />
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <Field label="Qty"><input type="number" min="0" className={inputCls} value={it.quantity} onChange={(e) => setItem(i, 'quantity', e.target.value)} /></Field>
                    <Field label="Unit"><input className={inputCls} value={it.unit} onChange={(e) => setItem(i, 'unit', e.target.value)} /></Field>
                    <Field label="Rate (₹)"><input type="number" min="0" className={inputCls} value={it.rate} onChange={(e) => setItem(i, 'rate', e.target.value)} /></Field>
                    <Field label="Disc %"><input type="number" min="0" max="100" className={inputCls} value={it.discountPercent} onChange={(e) => setItem(i, 'discountPercent', e.target.value)} /></Field>
                    {doc.applyGst && (
                      <Field label="GST %">
                        <select className={inputCls} value={it.gstPercent} onChange={(e) => setItem(i, 'gstPercent', Number(e.target.value))}>
                          {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
                        </select>
                      </Field>
                    )}
                  </div>
                  {doc.applyGst && <Field label="HSN / SAC" className="mt-2 block"><input className={`${inputCls} sm:w-48`} value={it.hsn} onChange={(e) => setItem(i, 'hsn', e.target.value)} /></Field>}
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setField('items', [...doc.items, { ...EMPTY_ITEM }])} className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold text-amber-700 hover:bg-amber-50"><Plus size={16} /> Add item</button>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <Field label="Shipping / other (₹)"><input type="number" min="0" className={inputCls} value={doc.shipping} onChange={(e) => setField('shipping', e.target.value)} /></Field>
              <Field label="Extra discount (₹)"><input type="number" min="0" className={inputCls} value={doc.extraDiscount} onChange={(e) => setField('extraDiscount', e.target.value)} /></Field>
              {doc.type === 'invoice' && <Field label="Amount paid (₹)"><input type="number" min="0" className={inputCls} value={doc.amountPaid} onChange={(e) => setField('amountPaid', e.target.value)} /></Field>}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Notes"><textarea rows={3} className={inputCls} value={doc.notes} onChange={(e) => setField('notes', e.target.value)} /></Field>
              <Field label="Terms & conditions"><textarea rows={3} className={inputCls} value={doc.terms} onChange={(e) => setField('terms', e.target.value)} /></Field>
              <Field label="Payment details (bank / UPI)" className="sm:col-span-2"><textarea rows={4} className={inputCls} value={doc.bank} onChange={(e) => setField('bank', e.target.value)} /></Field>
            </div>
          </section>
        </div>

        {/* kept mounted (hidden) while editing so Print works from the form screen too */}
        <div className={`min-w-0 overflow-x-auto ${pane === 'preview' ? '' : 'hidden print:block'}`}>
          <DocumentPreview doc={doc} />
        </div>
      </div>
    </div>
  );
};

export default BillGeneratorTab;
