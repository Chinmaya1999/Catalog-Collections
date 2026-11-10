const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  date: { type: Date, default: Date.now, required: true },
  title: { type: String, required: true, trim: true },
  category: { type: String, trim: true, default: 'Other' },
  amount: { type: Number, required: true, min: 0 },
  paymentMode: { type: String, enum: ['cash', 'upi', 'card', 'bank', 'cheque', 'other'], default: 'cash' },
  paidTo: { type: String, trim: true, default: '' },
  reference: { type: String, trim: true, default: '' },
  notes: { type: String, default: '' },
  screenshot: { type: String, default: '' } // optional payment screenshot / receipt (/uploads/expenses/...)
}, { timestamps: true });

expenseSchema.index({ date: -1 });
expenseSchema.index({ category: 1 });

module.exports = mongoose.model('Expense', expenseSchema);
