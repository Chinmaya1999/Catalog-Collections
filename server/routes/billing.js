const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const BillDocument = require('../models/BillDocument');
const Expense = require('../models/Expense');
const auth = require('../middleware/auth');

const router = express.Router();

const EXPENSE_DIR = path.join(__dirname, '../uploads/expenses');
fs.mkdirSync(EXPENSE_DIR, { recursive: true });
const uploadShot = multer({
  storage: multer.diskStorage({
    destination: EXPENSE_DIR,
    filename: (req, file, cb) =>
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname).toLowerCase()}`)
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    /\.(png|jpe?g|webp|gif|pdf)$/i.test(file.originalname)
      ? cb(null, true)
      : cb(new Error('Screenshot must be an image (PNG, JPG, WEBP) or PDF'))
}).single('screenshot');

// run multer but answer with JSON on upload errors
const shotMiddleware = (req, res, next) =>
  uploadShot(req, res, (err) => (err ? res.status(400).json({ message: err.message }) : next()));

const removeShot = (url) => {
  if (!url || !url.startsWith('/uploads/expenses/')) return;
  fs.unlink(path.join(EXPENSE_DIR, path.basename(url)), () => {});
};
router.use(auth);

const PREFIX = { invoice: 'INV', quotation: 'QTN' };

const nextNumber = async (type) => {
  const year = new Date().getFullYear();
  const prefix = `${PREFIX[type]}-${year}-`;
  const last = await BillDocument.findOne({ type, number: new RegExp(`^${prefix}`) }).sort({ number: -1 });
  const n = last ? parseInt(last.number.slice(prefix.length), 10) + 1 : 1;
  return `${prefix}${String(n || 1).padStart(4, '0')}`;
};

const pickDoc = (b) => ({
  date: b.date || new Date(),
  dueDate: b.dueDate || null,
  status: b.status,
  seller: b.seller,
  customer: b.customer,
  items: (b.items || []).filter((i) => i && String(i.description || '').trim()),
  applyGst: !!b.applyGst,
  interState: !!b.interState,
  shipping: Number(b.shipping) || 0,
  extraDiscount: Number(b.extraDiscount) || 0,
  amountPaid: Number(b.amountPaid) || 0,
  notes: b.notes || '',
  terms: b.terms || '',
  bank: b.bank || ''
});

// ---------- Documents (invoices & quotations) ----------
router.get('/documents/next-number', async (req, res) => {
  const type = req.query.type;
  if (!PREFIX[type]) return res.status(400).json({ message: 'Invalid type' });
  res.json({ number: await nextNumber(type) });
});

router.get('/documents', async (req, res) => {
  try {
    const filter = {};
    if (PREFIX[req.query.type]) filter.type = req.query.type;
    res.json(await BillDocument.find(filter).sort({ date: -1, createdAt: -1 }).limit(1000));
  } catch (e) {
    res.status(500).json({ message: 'Error fetching documents' });
  }
});

router.post('/documents', async (req, res) => {
  try {
    const { type } = req.body;
    if (!PREFIX[type]) return res.status(400).json({ message: 'Invalid type' });
    const data = pickDoc(req.body);
    if (!data.items.length) return res.status(400).json({ message: 'Add at least one item' });
    Object.assign(data, BillDocument.computeTotals(data));
    // retry on a number collision (two tabs saving at once)
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const doc = await BillDocument.create({
          ...data,
          type,
          number: (attempt === 0 && req.body.number && String(req.body.number).trim()) || await nextNumber(type)
        });
        return res.status(201).json(doc);
      } catch (e) {
        if (e.code !== 11000) throw e;
        if (attempt === 0 && req.body.number) {
          return res.status(409).json({ message: `Number ${req.body.number} already exists` });
        }
      }
    }
    res.status(409).json({ message: 'Could not allocate a document number, try again' });
  } catch (e) {
    console.error('Create document error:', e);
    res.status(500).json({ message: 'Error saving document' });
  }
});

router.put('/documents/:id', async (req, res) => {
  try {
    const doc = await BillDocument.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Not found' });
    const data = pickDoc(req.body);
    if (!data.items.length) return res.status(400).json({ message: 'Add at least one item' });
    Object.assign(data, BillDocument.computeTotals(data));
    if (req.body.number && req.body.number !== doc.number) data.number = String(req.body.number).trim();
    doc.set(data);
    await doc.save();
    res.json(doc);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'That number already exists' });
    console.error('Update document error:', e);
    res.status(500).json({ message: 'Error updating document' });
  }
});

router.patch('/documents/:id/status', async (req, res) => {
  try {
    const doc = await BillDocument.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Not found' });
    doc.status = req.body.status;
    if (doc.type === 'invoice' && doc.status === 'paid') doc.amountPaid = doc.total;
    await doc.save();
    res.json(doc);
  } catch (e) {
    res.status(400).json({ message: 'Invalid status' });
  }
});

router.delete('/documents/:id', async (req, res) => {
  try {
    await BillDocument.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (e) {
    res.status(500).json({ message: 'Error deleting document' });
  }
});

// ---------- Expenses ----------
router.get('/expenses', async (req, res) => {
  try {
    const { from, to, category } = req.query;
    const filter = {};
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = new Date(from);
      if (to) { const d = new Date(to); d.setHours(23, 59, 59, 999); filter.date.$lte = d; }
    }
    if (category) filter.category = category;
    res.json(await Expense.find(filter).sort({ date: -1, createdAt: -1 }).limit(5000));
  } catch (e) {
    res.status(500).json({ message: 'Error fetching expenses' });
  }
});

const pickExpense = (b) => ({
  date: b.date || new Date(),
  title: b.title,
  category: (b.category || 'Other').trim() || 'Other',
  amount: Number(b.amount),
  paymentMode: b.paymentMode || 'cash',
  paidTo: b.paidTo || '',
  reference: b.reference || '',
  notes: b.notes || ''
});

const validateExpense = (req, res) => {
  if (!String(req.body.title || '').trim()) { res.status(400).json({ message: 'Title is required' }); return false; }
  if (!(Number(req.body.amount) >= 0)) { res.status(400).json({ message: 'Valid amount is required' }); return false; }
  return true;
};

router.post('/expenses', shotMiddleware, async (req, res) => {
  const shot = req.file ? `/uploads/expenses/${req.file.filename}` : '';
  try {
    if (!validateExpense(req, res)) return removeShot(shot);
    res.status(201).json(await Expense.create({ ...pickExpense(req.body), screenshot: shot }));
  } catch (e) {
    removeShot(shot);
    res.status(500).json({ message: 'Error saving expense' });
  }
});

router.put('/expenses/:id', shotMiddleware, async (req, res) => {
  const shot = req.file ? `/uploads/expenses/${req.file.filename}` : '';
  try {
    if (!validateExpense(req, res)) return removeShot(shot);
    const exp = await Expense.findById(req.params.id);
    if (!exp) { removeShot(shot); return res.status(404).json({ message: 'Not found' }); }
    const old = exp.screenshot;
    exp.set(pickExpense(req.body));
    if (shot) exp.screenshot = shot;
    else if (req.body.removeScreenshot === 'true') exp.screenshot = '';
    await exp.save();
    if (old && old !== exp.screenshot) removeShot(old);
    res.json(exp);
  } catch (e) {
    removeShot(shot);
    res.status(500).json({ message: 'Error updating expense' });
  }
});

router.delete('/expenses/:id', async (req, res) => {
  try {
    const exp = await Expense.findByIdAndDelete(req.params.id);
    if (exp) removeShot(exp.screenshot);
    res.json({ message: 'Deleted' });
  } catch (e) {
    res.status(500).json({ message: 'Error deleting expense' });
  }
});

module.exports = router;
