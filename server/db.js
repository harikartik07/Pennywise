import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './cryptoUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DB_PATH = process.env.VERCEL
  ? '/tmp/pennywise.db'
  : path.join(__dirname, 'pennywise.db');

export const DEFAULT_CATEGORIES = [
  { name: 'Food', budget: 12000, icon: 'restaurant', color: '#0F766E' },
  { name: 'Transportation', budget: 6000, icon: 'directions_car', color: '#3E4853' },
  { name: 'Shopping', budget: 10000, icon: 'shopping_bag', color: '#34D399' },
  { name: 'Entertainment', budget: 3500, icon: 'movie', color: '#8B5CF6' },
  { name: 'Healthcare', budget: 5000, icon: 'medical_services', color: '#EC4899' },
  { name: 'Education', budget: 4000, icon: 'school', color: '#0284C7' },
  { name: 'Bills', budget: 15000, icon: 'receipt', color: '#16A36A' },
  { name: 'Others', budget: 4500, icon: 'more_horiz', color: '#94A3B8' },
];

const DEMO_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=160&q=80';

/** Format a Date in UTC YYYY-MM-DD, shifted by `deltaDays` or `deltaMonths`. */
function isoDateOffset({ days = 0, months = 0, fixedDay = null } = {}) {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + months, fixedDay ?? now.getUTCDate() + days));
  return d.toISOString().slice(0, 10);
}

/** Seed default categories for a newly created user. */
export function seedUserCategories(db, userId) {
  const insertCat = db.prepare(
    'INSERT INTO categories (user_id, name, budget, icon, color) VALUES (?, ?, ?, ?, ?)'
  );
  for (const cat of DEFAULT_CATEGORIES) {
    insertCat.run(userId, cat.name, cat.budget, cat.icon, cat.color);
  }
}

/** Seed sample transactions and notifications for the demo user. */
function seedDemoData(db, userId) {
  const today = isoDateOffset();
  const dayMinus = (n) => {
    const now = new Date();
    const day = Math.max(1, now.getUTCDate() - n);
    return isoDateOffset({ fixedDay: day });
  };
  const monthDate = (monthsBack, day) => isoDateOffset({ months: -monthsBack, fixedDay: day });

  const sampleTransactions = [
    // Today (3 transactions = ₹1,322.50)
    { title: 'BigBasket Groceries', category: 'Food', date: today, payment_method: 'UPI (GPay)', amount: 842.50, notes: 'Weekly groceries and fresh produce' },
    { title: 'Third Wave Coffee', category: 'Food', date: today, payment_method: 'HDFC Regalia •••• 4821', amount: 295.00, notes: 'Morning filter coffee and croissant' },
    { title: 'Uber Auto — Indiranagar', category: 'Transportation', date: today, payment_method: 'UPI (GPay)', amount: 185.00, notes: 'Client meeting commute' },
    // Earlier this month (month total = ₹34,285.00)
    { title: 'Airtel Broadband & Cloud', category: 'Bills', date: dayMinus(2), payment_method: 'SBI Savings •••• 7730', amount: 1499.00, notes: 'Monthly fiber & cloud backup' },
    { title: 'Croma — USB-C Hub', category: 'Shopping', date: dayMinus(3), payment_method: 'HDFC Regalia •••• 4821', amount: 2490.00, notes: 'Desk adapter replacement' },
    { title: 'Spotify Duo Plan', category: 'Entertainment', date: dayMinus(4), payment_method: 'HDFC Regalia •••• 4821', amount: 149.00, notes: 'Monthly music subscription' },
    { title: 'Apollo Health Checkup', category: 'Healthcare', date: dayMinus(5), payment_method: 'ICICI Amazon Pay •••• 1094', amount: 1990.00, notes: 'Annual preventive screening' },
    { title: 'Frontend Masters Subscription', category: 'Education', date: dayMinus(8), payment_method: 'HDFC Regalia •••• 4821', amount: 1950.00, notes: 'Engineering courses' },
    { title: 'BESCOM Electricity & Society', category: 'Bills', date: monthDate(0, 1), payment_method: 'SBI Savings •••• 7730', amount: 7250.00, notes: 'Monthly electricity & maintenance' },
    { title: 'Blinkit Pantry Restock', category: 'Food', date: monthDate(0, 3), payment_method: 'UPI (GPay)', amount: 2150.00, notes: 'Kitchen staples and dairy' },
    { title: 'Swiggy & Team Lunch', category: 'Food', date: monthDate(0, 5), payment_method: 'ICICI Amazon Pay •••• 1094', amount: 4820.00, notes: 'Team lunches & weekend dinner' },
    { title: 'IndianOil Fuel & Metro Card', category: 'Transportation', date: monthDate(0, 2), payment_method: 'ICICI Amazon Pay •••• 1094', amount: 3650.00, notes: 'Monthly petrol & metro recharge' },
    { title: 'Fabindia & Home Essentials', category: 'Shopping', date: monthDate(0, 4), payment_method: 'HDFC Regalia •••• 4821', amount: 2834.50, notes: 'Wardrobe & home supplies' },
    { title: 'PVR IMAX & Concert Tickets', category: 'Entertainment', date: monthDate(0, 6), payment_method: 'HDFC Regalia •••• 4821', amount: 1850.00, notes: 'Weekend entertainment' },
    { title: 'Technical Books & Workshop', category: 'Education', date: monthDate(0, 7), payment_method: 'HDFC Regalia •••• 4821', amount: 1200.00, notes: 'Reference books' },
    { title: 'Courier, Gifts & Misc', category: 'Others', date: monthDate(0, 4), payment_method: 'UPI (GPay)', amount: 1130.00, notes: 'Shipping and sundry items' },
    // Prior 5 months (for 6-month bar chart & quarterly reports)
    { title: 'Last Month Bills & Rent', category: 'Bills', date: monthDate(1, 5), payment_method: 'SBI Savings •••• 7730', amount: 14800.00, notes: 'Monthly recurring bills' },
    { title: 'Last Month Groceries & Dining', category: 'Food', date: monthDate(1, 14), payment_method: 'ICICI Amazon Pay •••• 1094', amount: 12429.00, notes: 'Food and dining total' },
    { title: 'Last Month Shopping & Transit', category: 'Shopping', date: monthDate(1, 21), payment_method: 'HDFC Regalia •••• 4821', amount: 10200.00, notes: 'Retail and transit' },

    { title: 'Month -2 Bills & Housing', category: 'Bills', date: monthDate(2, 4), payment_method: 'SBI Savings •••• 7730', amount: 15200.00, notes: 'Monthly utilities' },
    { title: 'Month -2 Electronics & Retail', category: 'Shopping', date: monthDate(2, 16), payment_method: 'HDFC Regalia •••• 4821', amount: 16400.00, notes: 'Workstation upgrade' },
    { title: 'Month -2 Dining & Travel', category: 'Food', date: monthDate(2, 22), payment_method: 'ICICI Amazon Pay •••• 1094', amount: 10200.00, notes: 'Food & dining' },

    { title: 'Month -3 Bills & Utilities', category: 'Bills', date: monthDate(3, 3), payment_method: 'SBI Savings •••• 7730', amount: 13500.00, notes: 'Monthly bills' },
    { title: 'Month -3 Food & Transit', category: 'Food', date: monthDate(3, 18), payment_method: 'UPI (GPay)', amount: 16000.00, notes: 'Groceries and commute' },

    { title: 'Month -4 Bills & Travel', category: 'Bills', date: monthDate(4, 5), payment_method: 'SBI Savings •••• 7730', amount: 18900.00, notes: 'Utilities and trip' },
    { title: 'Month -4 Dining & Shopping', category: 'Shopping', date: monthDate(4, 19), payment_method: 'HDFC Regalia •••• 4821', amount: 20000.00, notes: 'Travel & dining' },

    { title: 'Month -5 Bills & Living', category: 'Bills', date: monthDate(5, 6), payment_method: 'SBI Savings •••• 7730', amount: 16400.00, notes: 'Monthly utilities' },
    { title: 'Month -5 Food & Entertainment', category: 'Food', date: monthDate(5, 17), payment_method: 'ICICI Amazon Pay •••• 1094', amount: 16400.00, notes: 'Groceries & events' },
  ];

  const insertTx = db.prepare(`
    INSERT INTO transactions (user_id, title, category, date, payment_method, amount, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const tx of sampleTransactions) {
    insertTx.run(userId, tx.title, tx.category, tx.date, tx.payment_method, tx.amount, tx.notes);
  }

  const insertNotif = db.prepare(
    'INSERT INTO notifications (user_id, message, tone, time_label, is_read) VALUES (?, ?, ?, ?, ?)'
  );
  insertNotif.run(userId, 'Monthly spending is 8.4% lower than last month.', 'emerald', '2 hours ago', 0);
  insertNotif.run(userId, 'Food category reached 68% of your ₹12,000 monthly budget.', 'warning', 'Yesterday', 0);
}

/** Create and initialize a SQLite database connection with schema and demo seed. */
export function createDatabase(dbPath = DEFAULT_DB_PATH) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      plan TEXT NOT NULL DEFAULT 'Pro Plan',
      avatar_url TEXT NOT NULL,
      monthly_target REAL NOT NULL DEFAULT 40000,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      budget REAL NOT NULL DEFAULT 500,
      icon TEXT NOT NULL DEFAULT 'category',
      color TEXT NOT NULL DEFAULT '#16A36A',
      UNIQUE(user_id, name)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      amount REAL NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      tone TEXT NOT NULL DEFAULT 'emerald',
      time_label TEXT NOT NULL DEFAULT 'Just now',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const existing = db.prepare('SELECT id, monthly_target FROM users WHERE email = ?').get('alex@pennywise.io');
  if (!existing) {
    const result = db
      .prepare(
        'INSERT INTO users (name, email, password_hash, plan, avatar_url, monthly_target) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run('Alex Morgan', 'alex@pennywise.io', hashPassword('pennywise123'), 'Pro Plan', DEMO_AVATAR, 40000);
    const demoUserId = Number(result.lastInsertRowid);
    seedUserCategories(db, demoUserId);
    seedDemoData(db, demoUserId);
  } else if (existing.monthly_target === 4000) {
    const hasLegacyUsdSeed = db
      .prepare("SELECT id FROM transactions WHERE user_id = ? AND title = 'Whole Foods Market'")
      .get(existing.id);
    const txCount = db
      .prepare('SELECT COUNT(*) AS count FROM transactions WHERE user_id = ?')
      .get(existing.id);

    if (hasLegacyUsdSeed && txCount.count === 28) {
      db.prepare('UPDATE users SET monthly_target = 40000 WHERE id = ?').run(existing.id);
      const updateBudget = db.prepare('UPDATE categories SET budget = ? WHERE user_id = ? AND name = ?');
      for (const cat of DEFAULT_CATEGORIES) {
        updateBudget.run(cat.budget, existing.id, cat.name);
      }
      db.prepare('DELETE FROM transactions WHERE user_id = ?').run(existing.id);
      db.prepare('DELETE FROM notifications WHERE user_id = ?').run(existing.id);
      seedDemoData(db, existing.id);
    }
  }

  return db;
}
