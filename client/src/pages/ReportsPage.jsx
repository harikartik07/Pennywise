import { useCallback, useEffect, useState } from 'react';
import { apiRequest, downloadTransactionsCsv } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/format';

export default function ReportsPage() {
  const { showToast } = useToast();
  const [period, setPeriod] = useState('recent-q');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/reports?period=${encodeURIComponent(period)}`);
      setReport(res);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [period, showToast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const summary = report?.summary || {};

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Annualized spending statements, recurring charges, and tax-ready summaries.
        </p>
        <div className="flex items-center gap-gutter-sm shrink-0">
          <select
            aria-label="Select reporting period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-body-sm text-light-on-surface focus:border-emerald focus:ring-1 focus:ring-emerald"
          >
            <option value="recent-q">Last 3 Months (Current Quarter)</option>
            <option value="prior-q">Prior 3 Months</option>
            <option value="year">Rolling 12 Months</option>
          </select>
          <button
            type="button"
            onClick={() =>
              downloadTransactionsCsv()
                .then(() => showToast('CSV exported'))
                .catch((err) => showToast(err.message, 'error'))
            }
            className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:bg-primary-hover"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">download</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 3 Summary Metrics */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">Period total spend</span>
          <p className="font-display text-headline-lg text-light-on-surface tabular-nums">
            {loading ? '—' : formatCurrency(summary.periodTotal)}
          </p>
          <span className="font-body text-body-sm text-success tabular-nums">
            {report?.months?.length || 3}-month aggregated ledger
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">Monthly average</span>
          <p className="font-display text-headline-lg text-light-on-surface tabular-nums">
            {loading ? '—' : formatCurrency(summary.monthlyAverage)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Target cap: {formatCurrency(report?.monthlyTarget || 40000)}
          </span>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
          <span className="font-label text-label-lg text-light-on-surface-variant">Recurring commitments</span>
          <p className="font-display text-headline-lg text-light-on-surface tabular-nums">
            {loading ? '—' : formatCurrency(summary.recurringTotal)}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {summary.recurringCount || 0} bills &amp; subscriptions this month
          </span>
        </article>
      </section>

      {/* Monthly Statement Table */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden shadow-sm">
        <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
          <h2 className="font-title text-title-lg text-light-on-surface">Monthly statement breakdown</h2>
          <span className="font-label text-label-md text-light-on-surface-variant">
            {report?.fiscalYear || new Date().getUTCFullYear()} Fiscal Year
          </span>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                  Month
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                  Transactions
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                  Top category
                </th>
                <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant text-right">
                  Total spend
                </th>
                <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">
                  Variance
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {(report?.months || []).map((m, idx) => (
                <tr key={m.key} className="hover:bg-light-surface-container-low">
                  <td className="px-gutter-lg py-3.5 font-title text-title-md text-light-on-surface">{m.label}</td>
                  <td className="px-gutter-md py-3.5 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    {m.transactionCount}
                  </td>
                  <td className="px-gutter-md py-3.5">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${
                        idx === 0
                          ? 'bg-emerald-tint text-light-on-primary-container'
                          : 'bg-light-surface-container text-light-on-surface'
                      }`}
                    >
                      {m.topCategory}
                    </span>
                  </td>
                  <td className="px-gutter-md py-3.5 font-title text-title-md text-light-on-surface text-right tabular-nums">
                    {formatCurrency(m.total)}
                  </td>
                  <td
                    className={`px-gutter-lg py-3.5 font-label text-label-md text-right tabular-nums ${
                      m.variancePct > 0 ? 'text-light-error' : 'text-success'
                    }`}
                  >
                    {m.variancePct > 0 ? '+' : ''}
                    {m.variancePct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
