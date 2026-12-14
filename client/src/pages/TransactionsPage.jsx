import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest, downloadTransactionsCsv } from '../api/client';
import { useToast } from '../context/ToastContext';
import ExpenseModal from '../components/ExpenseModal';
import DeleteModal from '../components/DeleteModal';
import { CATEGORY_OPTIONS, formatCurrency, formatDisplayDate } from '../utils/format';

export default function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [dateRange, setDateRange] = useState('all');
  const [sort, setSort] = useState('date-desc');
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);

  useEffect(() => {
    const paramCat = searchParams.get('category');
    const paramSearch = searchParams.get('search');
    if (paramCat !== null) setCategory(paramCat || 'all');
    if (paramSearch !== null) setSearch(paramSearch);
  }, [searchParams]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        search,
        category,
        dateRange,
        sort,
        page: String(page),
        limit: '10',
      });
      const res = await apiRequest(`/transactions?${qs.toString()}`);
      setRows(res.transactions || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, category, dateRange, sort, page, showToast]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const clearFilters = () => {
    setSearch('');
    setCategory('all');
    setDateRange('all');
    setPage(1);
    setSearchParams({});
  };

  const handleSaveExpense = async (payload) => {
    if (payload.id) {
      await apiRequest(`/transactions/${payload.id}`, { method: 'PUT', body: payload });
      showToast('Expense updated');
    } else {
      await apiRequest('/transactions', { method: 'POST', body: payload });
      showToast('Expense saved to ledger');
    }
    await fetchTransactions();
  };

  const handleDeleteExpense = async () => {
    if (!deletingTx) return;
    await apiRequest(`/transactions/${deletingTx.id}`, { method: 'DELETE' });
    showToast('Transaction deleted');
    await fetchTransactions();
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Search, filter, and manage all recorded expenses across your accounts.
        </p>
        <div className="flex items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() =>
              downloadTransactionsCsv({ search, category, dateRange })
                .then(() => showToast('CSV exported'))
                .catch((err) => showToast(err.message, 'error'))
            }
            className="inline-flex items-center justify-center gap-gutter-sm px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg shadow-sm hover:bg-light-surface-container"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">download</span>
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:bg-primary-hover transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">add</span>
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <section
        aria-label="Transaction filters"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md shadow-sm grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-end"
      >
        <label className="md:col-span-4 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">Search by name</span>
          <div className="relative flex items-center">
            <span className="material-symbols-outlined text-lg text-light-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Merchant or expense name..."
              className="w-full pl-9 pr-3 py-2 rounded-md bg-light-surface border border-light-outline-variant text-body-sm text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
            />
          </div>
        </label>

        <label className="md:col-span-3 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">Category</span>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-md bg-light-surface border border-light-outline-variant text-body-sm text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
          >
            <option value="all">All categories</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>

        <label className="md:col-span-3 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">Date range</span>
          <select
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-md bg-light-surface border border-light-outline-variant text-body-sm text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
          >
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="week">Last 7 days</option>
            <option value="month">This month</option>
          </select>
        </label>

        <label className="md:col-span-2 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">Sort by</span>
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-md bg-light-surface border border-light-outline-variant text-body-sm text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none"
          >
            <option value="date-desc">Date (Newest)</option>
            <option value="date-asc">Date (Oldest)</option>
            <option value="amount-desc">Amount (High–Low)</option>
            <option value="amount-asc">Amount (Low–High)</option>
          </select>
        </label>
      </section>

      {/* Transactions Table */}
      <section aria-label="All transactions" className="flex flex-col gap-gutter-sm">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                    Expense name
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Category
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface">
                    Date {sort === 'date-asc' ? '↑' : sort === 'date-desc' ? '↓' : ''}
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Payment method
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant text-right">
                    Amount {sort === 'amount-asc' ? '↑' : sort === 'amount-desc' ? '↓' : ''}
                  </th>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              {!loading && rows.length > 0 && (
                <tbody className="divide-y divide-light-outline-variant">
                  {rows.map((tx) => (
                    <tr key={tx.id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-lg py-3.5 font-title text-title-md text-light-on-surface">
                        <div>{tx.title}</div>
                        {tx.notes && (
                          <div className="font-body text-label-md text-light-on-surface-variant truncate max-w-xs">
                            {tx.notes}
                          </div>
                        )}
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${
                            tx.category === 'Food'
                              ? 'bg-emerald-tint text-light-on-primary-container'
                              : 'bg-light-surface-container text-light-on-surface'
                          }`}
                        >
                          {tx.category}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {formatDisplayDate(tx.date)}
                      </td>
                      <td className="px-gutter-md py-3.5 font-body text-body-sm text-light-on-surface-variant">
                        {tx.payment_method}
                      </td>
                      <td className="px-gutter-md py-3.5 font-title text-title-md text-light-on-surface text-right tabular-nums">
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="px-gutter-lg py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTx(tx);
                              setModalOpen(true);
                            }}
                            className="p-1.5 rounded-DEFAULT text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
                            aria-label={`Edit ${tx.title}`}
                          >
                            <span className="material-symbols-outlined text-lg" aria-hidden="true">edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTx(tx)}
                            className="p-1.5 rounded-DEFAULT text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container"
                            aria-label={`Delete ${tx.title}`}
                          >
                            <span className="material-symbols-outlined text-lg" aria-hidden="true">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>

          {/* Loading Skeleton */}
          {loading && (
            <div className="divide-y divide-light-outline-variant">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="px-gutter-lg py-4 flex items-center justify-between gap-4 animate-pulse">
                  <div className="h-4 w-44 rounded bg-light-surface-container-high" />
                  <div className="h-5 w-20 rounded-full bg-light-surface-container" />
                  <div className="h-4 w-24 rounded bg-light-surface-container" />
                  <div className="h-4 w-32 rounded bg-light-surface-container" />
                  <div className="h-4 w-16 rounded bg-light-surface-container-high" />
                </div>
              ))}
            </div>
          )}

          {/* Empty State */}
          {!loading && rows.length === 0 && (
            <div className="py-14 px-gutter-lg flex flex-col items-center justify-center text-center gap-gutter-sm">
              <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-surface-container text-light-on-surface-variant">
                <span className="material-symbols-outlined text-2xl" aria-hidden="true">receipt_long</span>
              </span>
              <h2 className="font-title text-title-lg text-light-on-surface">No expenses match your filters</h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Try adjusting your search query, category, or date range, or record a new expense.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-2 px-4 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container"
              >
                Clear filters
              </button>
            </div>
          )}

          {/* Pagination Footer */}
          <footer className="px-gutter-lg py-3 bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between">
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Showing {rows.length} of {total} transactions (Page {page} of {totalPages})
            </span>
            <div className="flex items-center gap-gutter-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </footer>
        </div>
      </section>

      <ExpenseModal
        open={modalOpen}
        initialTx={editingTx}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveExpense}
      />

      <DeleteModal
        open={Boolean(deletingTx)}
        title={deletingTx?.title}
        onClose={() => setDeletingTx(null)}
        onConfirm={handleDeleteExpense}
      />
    </>
  );
}
