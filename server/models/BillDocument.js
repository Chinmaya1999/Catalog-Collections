const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  description: { type: String, trim: true, required: true },
  details: { type: String, trim: true, default: '' },
  hsn: { type: String, trim: true, default: '' },
  quantity: { type: Number, default: 1, min: 0 },
  unit: { type: String, trim: true, default: 'pcs' },
  rate: { type: Number, default: 0, min: 0 },
  discountPercent: { type: Number, default: 0, min: 0, max: 100 },
  gstPercent: { type: Number, default: 0, min: 0, max: 100 }
}, { _id: false });

const partySchema = new mongoose.Schema({
  name: { type: String, trim: true, default: '' },
  address: { type: String, trim: true, default: '' },
  phone: { type: String, trim: true, default: '' },
  email: { type: String, trim: true, default: '' },
  gstin: { type: String, trim: true, default: '' },
  ownedBy: { type: String, trim: true, default: '' }
}, { _id: false });

const billDocumentSchema = new mongoose.Schema({
  type: { type: String, enum: ['invoice', 'quotation'], required: true },
  number: { type: String, required: true, trim: true },
  date: { type: Date, default: Date.now },
  dueDate: { type: Date, default: null },     // invoice due date / quotation valid-until
  status: {
    type: String,
    enum: ['draft', 'sent', 'paid', 'partial', 'overdue', 'accepted', 'rejected', 'cancelled'],
    default: 'draft'
  },
  seller: { type: partySchema, default: () => ({}) },
  customer: { type: partySchema, default: () => ({}) },
  items: { type: [itemSchema], default: [] },
  applyGst: { type: Boolean, default: false },
  interState: { type: Boolean, default: false }, // IGST instead of CGST+SGST
  shipping: { type: Number, default: 0, min: 0 },
  extraDiscount: { type: Number, default: 0, min: 0 },
  amountPaid: { type: Number, default: 0, min: 0 },
  notes: { type: String, default: '' },
  terms: { type: String, default: '' },
  bank: { type: String, default: '' },
  // computed on save so list views / reports don't need to recompute
  subtotal: { type: Number, default: 0 },
  taxTotal: { type: Number, default: 0 },
  total: { type: Number, default: 0 }
}, { timestamps: true });

billDocumentSchema.index({ type: 1, number: 1 }, { unique: true });
billDocumentSchema.index({ type: 1, date: -1 });

billDocumentSchema.statics.computeTotals = function (doc) {
  let subtotal = 0;
  let tax = 0;
  (doc.items || []).forEach((it) => {
    const line = (it.quantity || 0) * (it.rate || 0) * (1 - (it.discountPercent || 0) / 100);
    subtotal += line;
    if (doc.applyGst) tax += line * (it.gstPercent || 0) / 100;
  });
  const round = (n) => Math.round(n * 100) / 100;
  const total = Math.max(0, subtotal + tax + (doc.shipping || 0) - (doc.extraDiscount || 0));
  return { subtotal: round(subtotal), taxTotal: round(tax), total: round(total) };
};

module.exports = mongoose.model('BillDocument', billDocumentSchema);
