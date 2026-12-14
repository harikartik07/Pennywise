import { useEffect, useRef, useState } from 'react';
import { CATEGORY_OPTIONS, PAYMENT_METHODS, getTodayIso } from '../utils/format';

export default function ExpenseModal({ open, initialTx, onClose, onSave }) {
  const dialogRef = useRef(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [date, setDate] = useState(getTodayIso());
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (initialTx) {
        setTitle(initialTx.title || '');
        setAmount(initialTx.amount != null ? String(initialTx.amount) : '');
        setCategory(initialTx.category || 'Food');
        setDate(initialTx.date || getTodayIso());
        setPaymentMethod(initialTx.payment_method || PAYMENT_METHODS[0]);
        setNotes(initialTx.notes || '');
      } else {
        setTitle('');
        setAmount('');
        setCategory('Food');
        setDate(getTodayIso());
        setPaymentMethod(PAYMENT_METHODS[0]);
        setNotes('');
      }
      setErrors({});
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialTx]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!title.trim()) nextErrors.title = 'Please enter an expense title.';
    const numAmount = parseFloat(amount);
    if (!amount || Number.isNaN(numAmount) || numAmount <= 0) {
      nextErrors.amount = 'Enter an amount greater than ₹0.00.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: initialTx?.id,
        title: title.trim(),
        amount: numAmount,
        category,
        date,
        paymentMethod,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setErrors({ submit: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-labelledby="expense-modal-title"
      className="w-full max-w-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-xl p-0"
    >
      <form onSubmit={handleSubmit} noValidate>
        <header className="flex items-start justify-between gap-gutter-md px-gutter-lg py-gutter-md border-b border-light-outline-variant">
          <div>
            <h2 id="expense-modal-title" className="font-title text-title-lg text-light-on-surface">
              {initialTx ? 'Edit expense' : 'Add expense'}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Record a new expense or update transaction details.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-DEFAULT text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">close</span>
          </button>
        </header>

        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          {errors.submit && (
            <div role="alert" className="px-3.5 py-2.5 rounded-md bg-light-error-container text-light-on-error-container text-body-sm">
              {errors.submit}
            </div>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Expense title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., BigBasket Groceries"
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
            />
            {errors.title && (
              <span role="alert" className="font-body text-body-sm text-light-error">
                {errors.title}
              </span>
            )}
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Amount (INR)</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface tabular-nums focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
              />
              {errors.amount && (
                <span role="alert" className="font-body text-body-sm text-light-error">
                  {errors.amount}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface tabular-nums focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Payment method</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>{pm}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Description / Notes</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional receipt notes or tax category..."
              className="w-full px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
            />
          </label>
        </div>

        <footer className="flex items-center justify-end gap-gutter-sm px-gutter-lg py-gutter-md bg-light-surface-container-low border-t border-light-outline-variant rounded-b-lg">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-primary-hover disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Expense'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
