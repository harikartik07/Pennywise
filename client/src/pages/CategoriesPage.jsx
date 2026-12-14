import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useToast } from '../context/ToastContext';
import ExpenseModal from '../components/ExpenseModal';
import { formatCurrency, formatWholeCurrency } from '../utils/format';

export default function CategoriesPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudgetCat, setEditingBudgetCat] = useState(null);
  const [budgetValue, setBudgetValue] = useState('');

  const loadCategories = useCallback(async () => {
    try {
      const res = await apiRequest('/categories');
      setCategories(res.categories || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleSaveExpense = async (payload) => {
    await apiRequest('/transactions', { method: 'POST', body: payload });
    showToast('Expense saved to ledger');
    await loadCategories();
  };

  const handleBudgetSubmit = async (e) => {
    e.preventDefault();
    const val = parseFloat(budgetValue);
    if (!val || val <= 0) {
      showToast('Enter a budget greater than ₹0', 'error');
      return;
    }
    try {
      await apiRequest(`/categories/${editingBudgetCat.id}`, {
        method: 'PUT',
        body: { budget: val },
      });
      setEditingBudgetCat(null);
      showToast('Category budget updated');
      await loadCategories();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Category-wise spending breakdown and transaction counts for the current month.
        </p>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:bg-primary-hover shrink-0"
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">add</span>
          <span>Add Expense</span>
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-gutter-md animate-pulse">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-48 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg" />
          ))}
        </div>
      ) : (
        <section
          aria-label="Expense categories"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-gutter-md items-stretch"
        >
          {categories.map((cat) => {
            const pct = Math.min(100, cat.utilizationPct);
            const overBudget = cat.utilizationPct > 100;
            const highlightIcon = cat.name === 'Food' || cat.name === 'Bills';
            return (
              <div
                key={cat.id}
                onClick={() => navigate(`/transactions?category=${encodeURIComponent(cat.name)}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/transactions?category=${encodeURIComponent(cat.name)}`);
                  }
                }}
                className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm hover:border-emerald transition-colors duration-state-change flex flex-col justify-between gap-gutter-md cursor-pointer"
              >
                <header className="flex items-center justify-between gap-gutter-sm">
                  <span
                    className={`inline-flex items-center justify-center w-10 h-10 rounded-md ${
                      highlightIcon ? 'bg-emerald-tint text-light-primary' : 'bg-light-surface-container text-light-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-xl" aria-hidden="true">
                      {cat.icon}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                      {cat.transactionCount} {cat.transactionCount === 1 ? 'transaction' : 'transactions'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingBudgetCat(cat);
                        setBudgetValue(String(cat.budget));
                      }}
                      aria-label={`Edit ${cat.name} budget`}
                      className="p-1 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
                    >
                      <span className="material-symbols-outlined text-base" aria-hidden="true">tune</span>
                    </button>
                  </div>
                </header>

                <div className="flex flex-col gap-1">
                  <h2 className="font-title text-title-lg text-light-on-surface">{cat.name}</h2>
                  <p className="font-display text-headline-md text-light-on-surface tabular-nums">
                    {formatCurrency(cat.spent)}
                  </p>
                  <p
                    className={`font-body text-body-sm tabular-nums ${
                      overBudget ? 'text-light-error' : 'text-light-on-surface-variant'
                    }`}
                  >
                    {cat.utilizationPct}% of {formatWholeCurrency(cat.budget)} budget
                  </p>
                </div>

                <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${overBudget ? 'bg-light-error' : 'bg-emerald'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </section>
      )}

      {editingBudgetCat && (
        <div className="fixed inset-0 z-40 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleBudgetSubmit}
            className="w-full max-w-sm rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-xl overflow-hidden"
          >
            <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-title text-title-lg text-light-on-surface">
                Edit {editingBudgetCat.name} budget
              </h2>
              <button
                type="button"
                onClick={() => setEditingBudgetCat(null)}
                className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">close</span>
              </button>
            </header>
            <div className="p-gutter-lg">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Monthly limit (INR)</span>
                <input
                  type="number"
                  step="1"
                  min="1"
                  value={budgetValue}
                  onChange={(e) => setBudgetValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface tabular-nums focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
                />
              </label>
            </div>
            <footer className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-t border-light-outline-variant flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setEditingBudgetCat(null)}
                className="px-4 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Save Budget
              </button>
            </footer>
          </form>
        </div>
      )}

      <ExpenseModal
        open={modalOpen}
        initialTx={null}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveExpense}
      />
    </>
  );
}
