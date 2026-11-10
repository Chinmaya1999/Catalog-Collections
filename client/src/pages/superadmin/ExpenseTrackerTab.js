import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Edit, X, Loader2, Download, Wallet, CalendarDays, TrendingUp, Tags, Paperclip, ImageIcon } from 'lucide-react';
import { API_ENDPOINTS, getImageUrl } from '../../config/api';
import { fmtDate, inr, toInputDate } from './billing/billUtils';

const CATEGORIES = ['Rent', 'Salary', 'Electricity', 'Transport', 'Packaging', 'Stock Purchase', 'Marketing', 'Maintenance', 'Tea & Food', 'Internet & Phone', 'Tax & Fees', 'Other'];
const MODES = ['cash', 'upi', 'card', 'bank', 'cheque', 'other'];
const authHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('adminToken')}` });
const inputCls = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100';

const emptyForm = () => ({ date: toInputDate(), title: '', category: 'Other', amount: '', paymentMode: 'cash', paidTo: '', reference: '', notes: '' });

const monthStart = () => { const d = new Date(); return toInputDate(new Date(d.getFullYear(), d.getMonth(), 1)); };

const ExpenseTrackerTab = () => {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(toInputDate());
  const [category, setCategory] = useState('');
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [shotFile, setShotFile] = useState(null);
  const [shotPreview, setShotPreview] = useState('');
  const [removeShot, setRemoveShot] = useState(false);

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ ...(from && { from }), ...(to && { to }), ...(category && { category }) });
      const res = await fetch(`${API_ENDPOINTS.billing}/expenses?${qs}`, { headers: authHeaders() });
      if (res.ok) setExpenses(await res.json());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }, [from, to, category]);

  useEffect(() => { fetchExpenses(); }, [fetchExpenses]);

  const stats = useMemo(() => {
    const total = expenses.reduce((a, e) => a + e.amount, 0);
    const today = toInputDate();
    const todayTotal = expenses.filter((e) => toInputDate(e.date) === today).reduce((a, e) => a + e.amount, 0);
    const byCat = {};
    expenses.forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const days = new Set(expenses.map((e) => toInputDate(e.date))).size;
    return { total, todayTotal, cats, avg: days ? total / days : 0 };
  }, [expenses]);

  const resetShot = (existing = '') => { setShotFile(null); setRemoveShot(false); setShotPreview(existing && !/\.pdf$/i.test(existing) ? getImageUrl(existing) : ''); };
  const openNew = () => { setForm(emptyForm()); setEditingId(null); setError(''); resetShot(); };
  const openEdit = (e) => { setForm({ ...e, date: toInputDate(e.date) }); setEditingId(e._id); setError(''); resetShot(e.screenshot); };
  const pickShot = (file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return setError('Screenshot must be under 10 MB');
    setError(''); setShotFile(file); setRemoveShot(false);
    setShotPreview(file.type.startsWith('image/') ? URL.createObjectURL(file) : '');
  };

  const save = async (ev) => {
    ev.preventDefault();
    if (!form.title.trim()) return setError('Enter what the money was spent on');
    if (!(Number(form.amount) > 0)) return setError('Enter a valid amount');
    setSaving(true); setError('');
    try {
      const url = editingId ? `${API_ENDPOINTS.billing}/expenses/${editingId}` : `${API_ENDPOINTS.billing}/expenses`;
      const fd = new FormData();
      ['date', 'title', 'category', 'amount', 'paymentMode', 'paidTo', 'reference', 'notes'].forEach((k) => fd.append(k, form[k] ?? ''));
      if (shotFile) fd.append('screenshot', shotFile);
      if (removeShot) fd.append('removeScreenshot', 'true');
      const res = await fetch(url, { method: editingId ? 'PUT' : 'POST', headers: { Authorization: authHeaders().Authorization }, body: fd });
      if (!res.ok) throw new Error((await res.json()).message || 'Save failed');
      setForm(null); fetchExpenses();
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };

  const remove = async (e) => {
    if (!window.confirm(`Delete expense “${e.title}” (₹ ${inr(e.amount)})?`)) return;
    await fetch(`${API_ENDPOINTS.billing}/expenses/${e._id}`, { method: 'DELETE', headers: authHeaders() });
    fetchExpenses();
  };

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Date', 'Title', 'Category', 'Amount', 'Mode', 'Paid To', 'Reference', 'Notes'],
      ...expenses.map((e) => [toInputDate(e.date), e.title, e.category, e.amount, e.paymentMode, e.paidTo, e.reference, e.notes])];
    const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `expenses-${from || 'all'}-to-${to || 'all'}.csv`; a.click();
    URL.revokeObjectURL(a.href);
  };

  const setRange = (f, t) => { setFrom(f); setTo(t); };
  const today = toInputDate();

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          [Wallet, 'Total in range', `₹ ${inr(stats.total)}`],
          [CalendarDays, "Today's spend", `₹ ${inr(stats.todayTotal)}`],
          [TrendingUp, 'Daily average', `₹ ${inr(stats.avg)}`],
          [Tags, 'Top category', stats.cats[0] ? `${stats.cats[0][0]}` : '—']
        ].map(([Icon, l, v]) => (
          <div key={l} className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Icon size={18} /></span>
            <div className="min-w-0"><p className="text-xs font-semibold text-slate-500">{l}</p><p className="truncate text-lg font-extrabold text-slate-950">{v}</p></div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <label><span className="mb-1 block text-xs font-semibold text-slate-500">From</span><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label><span className="mb-1 block text-xs font-semibold text-slate-500">To</span><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label><span className="mb-1 block text-xs font-semibold text-slate-500">Category</span>
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <div className="flex gap-1.5 text-xs font-bold">
          <button type="button" onClick={() => setRange(today, today)} className="rounded-lg bg-slate-100 px-3 py-2 text-slate-600 hover:bg-slate-200">Today</button>
          <button type="button" onClick={() => setRange(monthStart(), today)} className="rounded-lg bg-slate-100 px-3 py-2 text-slate-600 hover:bg-slate-200">This month</button>
          <button type="button" onClick={() => setRange('', '')} className="rounded-lg bg-slate-100 px-3 py-2 text-slate-600 hover:bg-slate-200">All time</button>
        </div>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={exportCsv} disabled={!expenses.length} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"><Download size={16} /> CSV</button>
          <button type="button" onClick={openNew} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"><Plus size={16} /> Add expense</button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          {loading ? (
            <div className="flex justify-center py-16"><Loader2 className="animate-spin text-slate-400" /></div>
          ) : expenses.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No expenses in this range. Click “Add expense” to record one.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Spent on</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Mode</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3" /></tr>
                </thead>
                <tbody>
                  {expenses.map((e) => (
                    <tr key={e._id} className="border-t border-slate-100 hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{fmtDate(e.date)}</td>
                      <td className="px-4 py-3"><p className="font-semibold text-slate-900">{e.title}{e.screenshot && <a href={getImageUrl(e.screenshot)} target="_blank" rel="noreferrer" title="View screenshot" className="ml-2 inline-flex align-middle text-amber-600 hover:text-amber-800"><Paperclip size={14} /></a>}</p>{(e.paidTo || e.notes) && <p className="text-xs text-slate-500">{[e.paidTo && `To: ${e.paidTo}`, e.notes].filter(Boolean).join(' · ')}</p>}</td>
                      <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">{e.category}</span></td>
                      <td className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">{e.paymentMode}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold">₹ {inr(e.amount)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button type="button" onClick={() => openEdit(e)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Edit size={16} /></button>
                        <button type="button" onClick={() => remove(e)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="h-fit rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-extrabold text-slate-900">By category</h3>
          {stats.cats.length === 0 ? <p className="text-sm text-slate-500">Nothing to show.</p> : (
            <ul className="space-y-3">
              {stats.cats.map(([c, v]) => (
                <li key={c}>
                  <div className="flex justify-between text-xs font-semibold"><span className="text-slate-700">{c}</span><span className="text-slate-900">₹ {inr(v)} · {Math.round((v / stats.total) * 100)}%</span></div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-amber-500" style={{ width: `${(v / stats.total) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onClick={() => setForm(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-950">{editingId ? 'Edit expense' : 'Add expense'}</h3>
              <button type="button" onClick={() => setForm(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
            </div>
            {error && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{error}</div>}
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">Spent on *</span><input autoFocus className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Shop rent, courier charges" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label><span className="mb-1 block text-xs font-semibold text-slate-500">Amount (₹) *</span><input type="number" min="0" step="0.01" className={inputCls} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
              <label><span className="mb-1 block text-xs font-semibold text-slate-500">Date</span><input type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
              <label><span className="mb-1 block text-xs font-semibold text-slate-500">Category</span>
                <input list="expense-cats" className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                <datalist id="expense-cats">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
              </label>
              <label><span className="mb-1 block text-xs font-semibold text-slate-500">Paid via</span>
                <select className={`${inputCls} uppercase`} value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}>{MODES.map((m) => <option key={m} value={m}>{m}</option>)}</select>
              </label>
              <label><span className="mb-1 block text-xs font-semibold text-slate-500">Paid to</span><input className={inputCls} value={form.paidTo} onChange={(e) => setForm({ ...form, paidTo: e.target.value })} /></label>
              <label><span className="mb-1 block text-xs font-semibold text-slate-500">Reference / bill no.</span><input className={inputCls} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></label>
            </div>
            <div>
              <span className="mb-1 block text-xs font-semibold text-slate-500">Payment screenshot / receipt (optional)</span>
              {shotPreview || shotFile || (editingId && form.screenshot && !removeShot) ? (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  {shotPreview ? <img src={shotPreview} alt="Screenshot" className="h-16 w-16 rounded-lg object-cover" /> : <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-white text-slate-400"><ImageIcon size={20} /></span>}
                  <p className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-600">{shotFile ? shotFile.name : 'Attached screenshot'}</p>
                  <button type="button" onClick={() => { setShotFile(null); setShotPreview(''); setRemoveShot(true); }} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={16} /></button>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 px-4 py-4 text-sm font-semibold text-slate-500 transition hover:border-amber-300 hover:bg-amber-50/40">
                  <Paperclip size={16} /> Upload screenshot (PNG, JPG, PDF · max 10 MB)
                  <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(ev) => { pickShot(ev.target.files[0]); ev.target.value = ''; }} />
                </label>
              )}
            </div>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">Notes</span><textarea rows={2} className={inputCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setForm(null)} className="rounded-xl px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100">Cancel</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin" />} Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default ExpenseTrackerTab;
