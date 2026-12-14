import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, downloadTransactionsCsv } from '../api/client';
import { useToast } from '../context/ToastContext';
import ExpenseModal from '../components/ExpenseModal';
import DeleteModal from '../components/DeleteModal';
import {
  formatCurrency,
  formatDisplayDate,
  formatWholeCurrency,
  getCategoryIcon,
} from '../utils/format';

function MonthlyBarChart({ series, target }) {
  const maxVal = Math.max(50000, target * 1.25, ...series.map((s) => s.total));
  const chartTop = 20;
  const chartBottom = 200;
  const chartHeight = chartBottom - chartTop;
  const yFor = (val) => chartBottom - Math.min(1, Math.max(0, val / maxVal)) * chartHeight;
  const targetY = yFor(target);
  const gridSteps = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox="0 0 640 230" className="w-full h-56" role="img" aria-label="Monthly expense bar chart">
        {gridSteps.map((step) => {
          const val = maxVal * step;
          const y = yFor(val);
          return (
            <g key={step}>
              <line
                x1="64"
                y1={y}
                x2="620"
                y2={y}
                stroke={step === 0 ? '#334155' : '#293548'}
                strokeWidth="1"
              />
              <text x="56" y={y + 4} textAnchor="end" fill="#A1AFC0" fontSize="10.5" fontFamily="Inter, sans-serif">
                {formatWholeCurrency(Math.round(val))}
              </text>
            </g>
          );
        })}

        <line
          x1="64"
          y1={targetY}
          x2="620"
          y2={targetY}
          stroke="#718096"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />

        {series.map((item, idx) => {
          const x = 90 + idx * 90;
          const y = yFor(item.total);
          const height = Math.max(4, chartBottom - y);
          const fill = item.isCurrent ? '#16A36A' : idx >= 3 ? '#1F6F54' : '#164A3B';
          return (
            <g key={item.key}>
              <rect x={x} y={y} width="44" height={height} rx="6" fill={fill} />
              {item.isCurrent && (
                <text
                  x={x + 22}
                  y={Math.max(14, y - 5)}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="Inter, sans-serif"
                >
                  {formatWholeCurrency(item.total)}
                </text>
              )}
              <text
                x={x + 22}
                y="220"
                textAnchor="middle"
                fill={item.isCurrent ? '#F8FAFC' : '#A1AFC0'}
                fontSize="12"
                fontWeight={item.isCurrent ? '600' : '400'}
                fontFamily="Inter, sans-serif"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function CategoryDonutChart({ breakdown, monthTotal }) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const active = breakdown.filter((c) => c.total > 0);
  const sum = active.reduce((acc, c) => acc + c.total, 0) || 1;
  let cumulative = 0;

  return (
    <div className="flex items-center justify-center py-2">
      <div className="relative w-40 h-40">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" role="img" aria-label="Category spending donut chart">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#1B2739" strokeWidth="14" />
          {active.map((cat) => {
            const dash = (cat.total / sum) * circumference;
            const offset = -cumulative;
            cumulative += dash;
            return (
              <circle
                key={cat.name}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={cat.color}
                strokeWidth="14"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-label text-label-md text-light-on-surface-variant">Month total</span>
          <span className="font-title text-title-lg text-light-on-surface tabular-nums">
            {formatWholeCurrency(monthTotal)}
          </span>
        </div>
      </div>
    </div>
  );
}

function SpendingTrendChart({ points }) {
  const maxVal = Math.max(10000, ...points.flatMap((p) => [p.current, p.previous])) * 1.15;
  const xStart = 66;
  const xEnd = 535;
  const yTop = 20;
  const yBottom = 150;
  const coords = points.map((p, i) => {
    const ratio = points.length > 1 ? i / (points.length - 1) : 1;
    const x = xStart + ratio * (xEnd - xStart);
    const yCur = yBottom - (p.current / maxVal) * (yBottom - yTop);
    const yPrev = yBottom - (p.previous / maxVal) * (yBottom - yTop);
    return { ...p, x, yCur, yPrev };
  });

  const buildPath = (key) =>
    coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c[key].toFixed(1)}`).join(' ');

  const curPath = coords.length ? buildPath('yCur') : 'M 66 150 L 535 150';
  const prevPath = coords.length ? buildPath('yPrev') : 'M 66 150 L 535 150';
  const areaPath = coords.length ? `${curPath} L ${xEnd} ${yBottom} L ${xStart} ${yBottom} Z` : '';
  const last = coords[coords.length - 1];

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox="0 0 560 175" className="w-full h-44" role="img" aria-label="Cumulative spending trend line chart">
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16A36A" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#16A36A" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.33, 0.66, 1].map((step) => {
          const val = maxVal * step;
          const y = yBottom - step * (yBottom - yTop);
          return (
            <g key={step}>
              <line x1="60" y1={y} x2="540" y2={y} stroke={step === 0 ? '#334155' : '#293548'} strokeWidth="1" />
              <text x="54" y={y + 4} textAnchor="end" fill="#A1AFC0" fontSize="10.5" fontFamily="Inter, sans-serif">
                {formatWholeCurrency(Math.round(val))}
              </text>
            </g>
          );
        })}

        <path d={prevPath} fill="none" stroke="#718096" strokeWidth="1.75" strokeDasharray="4 4" />
        {areaPath && <path d={areaPath} fill="url(#trendFill)" />}
        <path d={curPath} fill="none" stroke="#16A36A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {last && <circle cx={last.x} cy={last.yCur} r="4.5" fill="#16A36A" stroke="#151F30" strokeWidth="2" />}

        {coords.map((c, idx) => (
          <text
            key={c.day}
            x={idx === coords.length - 1 ? c.x - 18 : c.x}
            y="168"
            fill={idx === coords.length - 1 ? '#F8FAFC' : '#A1AFC0'}
            fontSize="11"
            fontWeight={idx === coords.length - 1 ? '600' : '400'}
            fontFamily="Inter, sans-serif"
          >
            {c.label}
          </text>
        ))}
      </svg>
    </div>
  );
}

export default function DashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiRequest('/dashboard');
      setData(res);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSaveExpense = async (payload) => {
    if (payload.id) {
      await apiRequest(`/transactions/${payload.id}`, { method: 'PUT', body: payload });
      showToast('Expense updated');
    } else {
      await apiRequest('/transactions', { method: 'POST', body: payload });
      showToast('Expense saved to ledger');
    }
    await loadDashboard();
  };

  const handleDeleteExpense = async () => {
    if (!deletingTx) return;
    await apiRequest(`/transactions/${deletingTx.id}`, { method: 'DELETE' });
    showToast('Transaction deleted');
    await loadDashboard();
  };

  const handleExport = async () => {
    try {
      await downloadTransactionsCsv();
      showToast('CSV exported');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-gutter-lg animate-pulse">
        <div className="h-10 bg-light-surface-container rounded-lg w-2/3" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg" />
          ))}
        </div>
        <div className="h-64 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg" />
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const deltaSign = kpis.momDeltaPct > 0 ? '+' : '';
  const deltaPositive = kpis.momDeltaPct <= 0;
  const latestTrend = data?.trendPoints?.[data.trendPoints.length - 1];
  const paceDiff = latestTrend ? latestTrend.current - latestTrend.previous : 0;

  return (
    <>
      {/* Page Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Overview of your spending, category distribution, and recent ledger activity for {data?.currentMonthLabel}.
        </p>
        <div className="flex items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-gutter-sm px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg shadow-sm hover:bg-light-surface-container transition-colors duration-state-change"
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
            className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg shadow-sm hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald focus-visible:ring-offset-2 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">add</span>
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* 4 Summary KPI Cards */}
      <section aria-label="Expense summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">Total expenses</h2>
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-surface-container text-light-on-surface-variant">
              <span className="material-symbols-outlined text-lg" aria-hidden="true">account_balance_wallet</span>
            </span>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-display text-headline-lg text-light-on-surface tabular-nums">
              {formatCurrency(kpis.totalYtd)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Year to date across {kpis.categoryCount} categories
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">This month&apos;s expenses</h2>
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-emerald-tint text-light-primary">
              <span className="material-symbols-outlined text-lg" aria-hidden="true">calendar_month</span>
            </span>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-display text-headline-lg text-light-on-surface tabular-nums">
              {formatCurrency(kpis.thisMonthTotal)}
            </p>
            <p className={`font-body text-body-sm tabular-nums ${deltaPositive ? 'text-success' : 'text-light-error'}`}>
              {deltaSign}{kpis.momDeltaPct}% vs {kpis.prevMonthName} ({formatCurrency(kpis.prevMonthTotal)})
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">Today&apos;s expenses</h2>
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-surface-container text-light-on-surface-variant">
              <span className="material-symbols-outlined text-lg" aria-hidden="true">today</span>
            </span>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-display text-headline-lg text-light-on-surface tabular-nums">
              {formatCurrency(kpis.todayTotal)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {kpis.todayCount} {kpis.todayCount === 1 ? 'transaction' : 'transactions'} recorded today
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">Number of transactions</h2>
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-surface-container text-light-on-surface-variant">
              <span className="material-symbols-outlined text-lg" aria-hidden="true">swap_horiz</span>
            </span>
          </header>
          <div className="flex flex-col gap-1">
            <p className="font-display text-headline-lg text-light-on-surface tabular-nums">
              {kpis.transactionCount}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Avg. {formatCurrency(kpis.avgTransaction)} per transaction
            </p>
          </div>
        </article>
      </section>

      {/* Analytics Row 1 */}
      <section aria-label="Financial analytics" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">Monthly expenses</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                6-month spending comparison against {formatWholeCurrency(data?.monthlyTarget)} monthly target
              </p>
            </div>
            <div className="flex items-center gap-gutter-md">
              <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald" /> Actual spend
              </span>
              <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant">
                <span className="w-3 border-t-2 border-dashed border-light-outline" /> {formatWholeCurrency(data?.monthlyTarget)} target
              </span>
            </div>
          </header>

          <MonthlyBarChart series={data?.monthlySeries || []} target={data?.monthlyTarget || 40000} />
        </article>

        <article className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">Category breakdown</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">Current month distribution</p>
            </div>
            <Link to="/categories" className="font-label text-label-md text-light-primary hover:underline">
              View all
            </Link>
          </header>

          <CategoryDonutChart
            breakdown={data?.categoryBreakdown || []}
            monthTotal={kpis.thisMonthTotal}
          />

          <ul className="flex flex-col gap-2">
            {(data?.categoryBreakdown || []).slice(0, 4).map((cat) => (
              <li key={cat.name} className="flex items-center justify-between text-body-sm">
                <span className="flex items-center gap-2 text-light-on-surface">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span>{cat.name}</span>
                </span>
                <span className="font-title text-title-md text-light-on-surface tabular-nums">
                  {formatCurrency(cat.total)}
                </span>
              </li>
            ))}
          </ul>
        </article>
      </section>

      {/* Analytics Row 2 */}
      <section aria-label="Spending trend and activity" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">Monthly spending trend</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Cumulative spend pace vs {kpis.prevMonthName}
              </p>
            </div>
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md tabular-nums ${
                paceDiff <= 0
                  ? 'bg-emerald-tint text-light-on-primary-container'
                  : 'bg-warning-container text-on-warning-container'
              }`}
            >
              {paceDiff <= 0 ? 'On track' : 'Above pace'} ({paceDiff <= 0 ? '-' : '+'}
              {formatCurrency(Math.abs(paceDiff))})
            </span>
          </header>

          <SpendingTrendChart points={data?.trendPoints || []} />
        </article>

        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-lg text-light-on-surface">Recent spending activity</h2>
            <span className="font-label text-label-md text-light-on-surface-variant">Live feed</span>
          </header>

          <ul className="flex flex-col divide-y divide-light-outline-variant">
            {(data?.recentTransactions || []).slice(0, 4).map((tx, idx) => (
              <li key={tx.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`inline-flex items-center justify-center w-8 h-8 rounded-md shrink-0 ${
                      idx === 0
                        ? 'bg-emerald-tint text-light-primary'
                        : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">
                      {getCategoryIcon(tx.category)}
                    </span>
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-light-on-surface truncate">{tx.title}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                      {formatDisplayDate(tx.date)} • {tx.payment_method}
                    </p>
                  </div>
                </div>
                <span className="font-title text-title-md text-light-on-surface tabular-nums shrink-0">
                  -{formatCurrency(tx.amount)}
                </span>
              </li>
            ))}
            {(data?.recentTransactions || []).length === 0 && (
              <li className="py-6 text-center text-body-sm text-light-on-surface-variant">
                No expenses recorded yet. Click &ldquo;Add Expense&rdquo; to get started.
              </li>
            )}
          </ul>
        </article>
      </section>

      {/* Recent Transactions Table */}
      <section aria-label="Recent transactions" className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-title-lg text-light-on-surface">Recent transactions</h2>
          <Link to="/transactions" className="font-label text-label-lg text-light-primary hover:underline">
            View all transactions →
          </Link>
        </div>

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
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Date
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant">
                    Payment method
                  </th>
                  <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant text-right">
                    Amount
                  </th>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {(data?.recentTransactions || []).map((tx) => (
                  <tr key={tx.id} className="hover:bg-light-surface-container-low transition-colors duration-state-change">
                    <td className="px-gutter-lg py-3.5 font-title text-title-md text-light-on-surface">{tx.title}</td>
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
                {(data?.recentTransactions || []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-gutter-lg py-10 text-center text-body-md text-light-on-surface-variant">
                      No transactions yet. Add your first expense above.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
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
