import { Router } from 'express';
import { requireAuth } from './auth.js';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Return `{ year, monthIndex, yyyyMm, todayIso }` in UTC for consistent date math. */
function getDateAnchors() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const monthIndex = now.getUTCMonth();
  const yyyyMm = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const todayIso = now.toISOString().slice(0, 10);
  return { year, monthIndex, yyyyMm, todayIso };
}

/** Return `YYYY-MM` and display label for `deltaMonths` relative to current month. */
function shiftMonth(year, monthIndex, deltaMonths) {
  const d = new Date(Date.UTC(year, monthIndex + deltaMonths, 1));
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  return {
    yyyyMm: `${y}-${String(m + 1).padStart(2, '0')}`,
    shortLabel: MONTH_NAMES[m],
    fullLabel: `${FULL_MONTH_NAMES[m]} ${y}`,
  };
}

/** Escape a single CSV cell safely. */
function csvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Build filtered SQL WHERE clause for transactions belonging to `userId`. */
function buildTxFilter(userId, query, todayIso) {
  const clauses = ['user_id = ?'];
  const params = [userId];

  const search = String(query.search || '').trim();
  if (search) {
    clauses.push('(LOWER(title) LIKE ? OR LOWER(payment_method) LIKE ? OR LOWER(notes) LIKE ?)');
    const like = `%${search.toLowerCase()}%`;
    params.push(like, like, like);
  }

  const category = String(query.category || 'all').trim();
  if (category && category !== 'all') {
    clauses.push('category = ?');
    params.push(category);
  }

  const dateRange = String(query.dateRange || 'all').trim();
  if (dateRange === 'today') {
    clauses.push('date = ?');
    params.push(todayIso);
  } else if (dateRange === 'week') {
    const d = new Date(`${todayIso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 7);
    clauses.push('date >= ?');
    params.push(d.toISOString().slice(0, 10));
  } else if (dateRange === 'month') {
    clauses.push('date LIKE ?');
    params.push(`${todayIso.slice(0, 7)}%`);
  }

  return { whereSql: clauses.join(' AND '), params };
}

/** Create application domain router (dashboard, transactions, categories, reports, notifications). */
export function createAppRouter(db) {
  const router = Router();
  const auth = requireAuth(db);

  router.use(auth);

  // Dashboard analytics summary
  router.get('/dashboard', (req, res) => {
    const { year, monthIndex, yyyyMm, todayIso } = getDateAnchors();
    const prevMonth = shiftMonth(year, monthIndex, -1);
    const user = db.prepare('SELECT monthly_target FROM users WHERE id = ?').get(req.userId);
    const monthlyTarget = user?.monthly_target || 40000;

    const ytdPrefix = `${year}-%`;
    const ytdRow = db
      .prepare('SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM transactions WHERE user_id = ? AND date LIKE ?')
      .get(req.userId, ytdPrefix);

    const monthRow = db
      .prepare('SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM transactions WHERE user_id = ? AND date LIKE ?')
      .get(req.userId, `${yyyyMm}%`);

    const prevMonthRow = db
      .prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE user_id = ? AND date LIKE ?')
      .get(req.userId, `${prevMonth.yyyyMm}%`);

    const todayRow = db
      .prepare('SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM transactions WHERE user_id = ? AND date = ?')
      .get(req.userId, todayIso);

    const allCountRow = db
      .prepare('SELECT COUNT(*) AS count FROM transactions WHERE user_id = ?')
      .get(req.userId);

    const categoryCountRow = db
      .prepare('SELECT COUNT(*) AS count FROM categories WHERE user_id = ?')
      .get(req.userId);

    // 6-month bar chart series
    const monthlySeries = [];
    for (let offset = -5; offset <= 0; offset++) {
      const m = shiftMonth(year, monthIndex, offset);
      const row = db
        .prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE user_id = ? AND date LIKE ?')
        .get(req.userId, `${m.yyyyMm}%`);
      monthlySeries.push({
        key: m.yyyyMm,
        label: m.shortLabel,
        fullLabel: m.fullLabel,
        total: Number(row.total.toFixed(2)),
        isCurrent: offset === 0,
      });
    }

    // Category breakdown for current month
    const categories = db
      .prepare('SELECT name, budget, icon, color FROM categories WHERE user_id = ? ORDER BY id ASC')
      .all(req.userId);
    const catTotals = db
      .prepare(
        'SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM transactions WHERE user_id = ? AND date LIKE ? GROUP BY category'
      )
      .all(req.userId, `${yyyyMm}%`);
    const catMap = new Map(catTotals.map((r) => [r.category, r]));

    const categoryBreakdown = categories
      .map((cat) => {
        const hit = catMap.get(cat.name);
        return {
          name: cat.name,
          color: cat.color,
          icon: cat.icon,
          total: Number((hit?.total || 0).toFixed(2)),
          count: hit?.count || 0,
        };
      })
      .sort((a, b) => b.total - a.total);

    // Cumulative daily spend pace (current month vs previous month across 4 milestone days)
    const monthTx = db
      .prepare('SELECT date, amount FROM transactions WHERE user_id = ? AND date LIKE ? ORDER BY date ASC')
      .all(req.userId, `${yyyyMm}%`);
    const prevTx = db
      .prepare('SELECT date, amount FROM transactions WHERE user_id = ? AND date LIKE ? ORDER BY date ASC')
      .all(req.userId, `${prevMonth.yyyyMm}%`);

    const currentDay = Math.max(1, Number(todayIso.slice(8, 10)));
    const checkpoints = [1, Math.max(2, Math.round(currentDay * 0.35)), Math.max(3, Math.round(currentDay * 0.7)), currentDay];
    const uniqueCheckpoints = [...new Set(checkpoints)].sort((a, b) => a - b);

    const sumUpToDay = (rows, maxDay) =>
      rows
        .filter((r) => Number(r.date.slice(8, 10)) <= maxDay)
        .reduce((acc, r) => acc + r.amount, 0);

    const trendPoints = uniqueCheckpoints.map((day) => ({
      day,
      label: `${MONTH_NAMES[monthIndex]} ${day}`,
      current: Number(sumUpToDay(monthTx, day).toFixed(2)),
      previous: Number(sumUpToDay(prevTx, day).toFixed(2)),
    }));

    const recentTransactions = db
      .prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 5')
      .all(req.userId);

    const thisMonthTotal = Number(monthRow.total.toFixed(2));
    const prevMonthTotal = Number(prevMonthRow.total.toFixed(2));
    const momDeltaPct =
      prevMonthTotal > 0 ? Number((((thisMonthTotal - prevMonthTotal) / prevMonthTotal) * 100).toFixed(1)) : 0;

    return res.json({
      kpis: {
        totalYtd: Number(ytdRow.total.toFixed(2)),
        categoryCount: categoryCountRow.count,
        thisMonthTotal,
        prevMonthTotal,
        prevMonthName: prevMonth.fullLabel.split(' ')[0],
        momDeltaPct,
        todayTotal: Number(todayRow.total.toFixed(2)),
        todayCount: todayRow.count,
        transactionCount: monthRow.count || allCountRow.count,
        totalTransactionsAllTime: allCountRow.count,
        avgTransaction: monthRow.count > 0 ? Number((thisMonthTotal / monthRow.count).toFixed(2)) : 0,
      },
      currentMonthLabel: shiftMonth(year, monthIndex, 0).fullLabel,
      monthlyTarget,
      monthlySeries,
      categoryBreakdown,
      trendPoints,
      recentTransactions,
    });
  });

  // Transactions list with search, filter, sort, pagination
  router.get('/transactions', (req, res) => {
    const { todayIso } = getDateAnchors();
    const { whereSql, params } = buildTxFilter(req.userId, req.query, todayIso);

    const sortMap = {
      'date-desc': 'date DESC, id DESC',
      'date-asc': 'date ASC, id ASC',
      'amount-desc': 'amount DESC, id DESC',
      'amount-asc': 'amount ASC, id ASC',
    };
    const orderBy = sortMap[req.query.sort] || sortMap['date-desc'];

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const totalRow = db
      .prepare(`SELECT COUNT(*) AS count FROM transactions WHERE ${whereSql}`)
      .get(...params);

    const rows = db
      .prepare(`SELECT * FROM transactions WHERE ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
      .all(...params, limit, offset);

    return res.json({
      transactions: rows,
      total: totalRow.count,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(totalRow.count / limit)),
    });
  });

  // Export CSV
  router.get('/transactions/export', (req, res) => {
    const { todayIso } = getDateAnchors();
    const { whereSql, params } = buildTxFilter(req.userId, req.query, todayIso);
    const rows = db
      .prepare(`SELECT title, category, date, payment_method, amount, notes FROM transactions WHERE ${whereSql} ORDER BY date DESC, id DESC`)
      .all(...params);

    const header = ['Title', 'Category', 'Date', 'Payment Method', 'Amount (INR)', 'Notes'].join(',');
    const lines = rows.map((r) =>
      [r.title, r.category, r.date, r.payment_method, r.amount.toFixed(2), r.notes].map(csvCell).join(',')
    );
    const csv = [header, ...lines].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="pennywise-expenses-${todayIso}.csv"`);
    return res.send(csv);
  });

  // Create transaction
  router.post('/transactions', (req, res) => {
    const title = String(req.body?.title || '').trim();
    const amount = Number(req.body?.amount);
    const category = String(req.body?.category || 'Others').trim();
    const date = String(req.body?.date || getDateAnchors().todayIso).trim();
    const paymentMethod = String(req.body?.paymentMethod || 'UPI (GPay)').trim();
    const notes = String(req.body?.notes || '').trim();

    if (!title) return res.status(400).json({ error: 'Please enter an expense title.' });
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Enter an amount greater than ₹0.00.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Enter a valid date (YYYY-MM-DD).' });
    }

    const result = db
      .prepare(
        'INSERT INTO transactions (user_id, title, category, date, payment_method, amount, notes) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(req.userId, title, category, date, paymentMethod, Number(amount.toFixed(2)), notes);

    const created = db.prepare('SELECT * FROM transactions WHERE id = ?').get(Number(result.lastInsertRowid));
    return res.status(201).json({ transaction: created });
  });

  // Update transaction
  router.put('/transactions/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?').get(id, req.userId);
    if (!existing) return res.status(404).json({ error: 'Transaction not found.' });

    const title = String(req.body?.title ?? existing.title).trim();
    const amount = req.body?.amount !== undefined ? Number(req.body.amount) : existing.amount;
    const category = String(req.body?.category ?? existing.category).trim();
    const date = String(req.body?.date ?? existing.date).trim();
    const paymentMethod = String(req.body?.paymentMethod ?? existing.payment_method).trim();
    const notes = String(req.body?.notes ?? existing.notes).trim();

    if (!title) return res.status(400).json({ error: 'Please enter an expense title.' });
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Enter an amount greater than ₹0.00.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Enter a valid date (YYYY-MM-DD).' });
    }

    db.prepare(
      'UPDATE transactions SET title = ?, category = ?, date = ?, payment_method = ?, amount = ?, notes = ? WHERE id = ? AND user_id = ?'
    ).run(title, category, date, paymentMethod, Number(amount.toFixed(2)), notes, id, req.userId);

    const updated = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
    return res.json({ transaction: updated });
  });

  // Delete transaction
  router.delete('/transactions/:id', (req, res) => {
    const id = Number(req.params.id);
    const result = db.prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?').run(id, req.userId);
    if (result.changes === 0) return res.status(404).json({ error: 'Transaction not found.' });
    return res.json({ ok: true });
  });

  // Categories with current month totals & counts
  router.get('/categories', (req, res) => {
    const { yyyyMm } = getDateAnchors();
    const categories = db
      .prepare('SELECT * FROM categories WHERE user_id = ? ORDER BY id ASC')
      .all(req.userId);

    const stats = db
      .prepare(
        'SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM transactions WHERE user_id = ? AND date LIKE ? GROUP BY category'
      )
      .all(req.userId, `${yyyyMm}%`);
    const map = new Map(stats.map((s) => [s.category, s]));

    const enriched = categories.map((c) => {
      const s = map.get(c.name);
      const spent = Number((s?.total || 0).toFixed(2));
      const pct = c.budget > 0 ? Math.round((spent / c.budget) * 100) : 0;
      return {
        id: c.id,
        name: c.name,
        budget: c.budget,
        icon: c.icon,
        color: c.color,
        spent,
        transactionCount: s?.count || 0,
        utilizationPct: pct,
      };
    });

    return res.json({ categories: enriched });
  });

  // Update category budget
  router.put('/categories/:id', (req, res) => {
    const id = Number(req.params.id);
    const budget = Number(req.body?.budget);
    if (!Number.isFinite(budget) || budget <= 0) {
      return res.status(400).json({ error: 'Budget must be greater than ₹0.' });
    }
    const result = db
      .prepare('UPDATE categories SET budget = ? WHERE id = ? AND user_id = ?')
      .run(Number(budget.toFixed(2)), id, req.userId);
    if (result.changes === 0) return res.status(404).json({ error: 'Category not found.' });
    const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    return res.json({ category: updated });
  });

  // Reports for Q4 / Q3 / Full Year
  router.get('/reports', (req, res) => {
    const { year, monthIndex } = getDateAnchors();
    const period = String(req.query.period || 'recent-q').trim();
    const user = db.prepare('SELECT monthly_target FROM users WHERE id = ?').get(req.userId);
    const monthlyTarget = user?.monthly_target || 40000;

    let monthOffsets = [0, -1, -2];
    if (period === 'prior-q') monthOffsets = [-3, -4, -5];
    if (period === 'year') monthOffsets = Array.from({ length: 12 }, (_, i) => -i);

    const months = monthOffsets.map((offset) => {
      const m = shiftMonth(year, monthIndex, offset);
      const summary = db
        .prepare('SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM transactions WHERE user_id = ? AND date LIKE ?')
        .get(req.userId, `${m.yyyyMm}%`);
      const topCat = db
        .prepare(
          'SELECT category, SUM(amount) AS total FROM transactions WHERE user_id = ? AND date LIKE ? GROUP BY category ORDER BY total DESC LIMIT 1'
        )
        .get(req.userId, `${m.yyyyMm}%`);

      const prev = shiftMonth(year, monthIndex, offset - 1);
      const prevSummary = db
        .prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE user_id = ? AND date LIKE ?')
        .get(req.userId, `${prev.yyyyMm}%`);

      const total = Number(summary.total.toFixed(2));
      const variancePct =
        prevSummary.total > 0 ? Number((((total - prevSummary.total) / prevSummary.total) * 100).toFixed(1)) : 0;

      return {
        key: m.yyyyMm,
        label: m.fullLabel,
        transactionCount: summary.count,
        topCategory: topCat?.category || 'None',
        total,
        variancePct,
      };
    });

    const periodTotal = Number(months.reduce((sum, m) => sum + m.total, 0).toFixed(2));
    const activeMonths = months.filter((m) => m.total > 0).length || months.length;
    const monthlyAverage = Number((periodTotal / activeMonths).toFixed(2));

    // Recurring bills & subscriptions heuristic from Bills + Education + Entertainment
    const recurringRow = db
      .prepare(
        "SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM transactions WHERE user_id = ? AND date LIKE ? AND category IN ('Bills', 'Entertainment', 'Education')"
      )
      .get(req.userId, `${shiftMonth(year, monthIndex, 0).yyyyMm}%`);

    return res.json({
      period,
      fiscalYear: year,
      monthlyTarget,
      summary: {
        periodTotal,
        monthlyAverage,
        recurringTotal: Number(recurringRow.total.toFixed(2)),
        recurringCount: recurringRow.count,
      },
      months,
    });
  });

  // Notifications
  router.get('/notifications', (req, res) => {
    const items = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 10')
      .all(req.userId);
    const unreadCount = items.filter((n) => !n.is_read).length;
    return res.json({ notifications: items, unreadCount });
  });

  router.put('/notifications/read', (req, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.userId);
    return res.json({ ok: true });
  });

  return router;
}
