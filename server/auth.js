import { Router } from 'express';
import { hashPassword, verifyPassword, signToken, verifyToken } from './cryptoUtils.js';
import { seedUserCategories } from './db.js';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=160&q=80';

/** Strip sensitive fields before sending a user object to the client. */
function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    plan: row.plan,
    avatarUrl: row.avatar_url,
    monthlyTarget: row.monthly_target,
  };
}

/** Express middleware that verifies the Bearer JWT and attaches `req.userId`. */
export function requireAuth(db) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const payload = verifyToken(token);
    if (!payload?.sub) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'User session is no longer valid' });
    }
    req.userId = user.id;
    return next();
  };
}

/** Create auth and account-settings router. */
export function createAuthRouter(db) {
  const router = Router();
  const auth = requireAuth(db);

  router.post('/register', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!name) return res.status(400).json({ error: 'Full name is required' });
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Valid email is required' });
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const result = db
      .prepare('INSERT INTO users (name, email, password_hash, plan, avatar_url) VALUES (?, ?, ?, ?, ?)')
      .run(name, email, hashPassword(password), 'Starter Plan', DEFAULT_AVATAR);

    const userId = Number(result.lastInsertRowid);
    seedUserCategories(db, userId);
    db.prepare(
      'INSERT INTO notifications (user_id, message, tone, time_label, is_read) VALUES (?, ?, ?, ?, 0)'
    ).run(userId, 'Welcome to Pennywise! Add your first expense to track your budget.', 'emerald', 'Just now');

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    return res.status(201).json({ token: signToken(userId), user: publicUser(user) });
  });

  router.post('/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    return res.json({ token: signToken(user.id), user: publicUser(user) });
  });

  router.get('/me', auth, (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    return res.json({ user: publicUser(user) });
  });

  router.put('/profile', auth, (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const avatarUrl = String(req.body?.avatarUrl || '').trim();
    const monthlyTarget = Number(req.body?.monthlyTarget);

    if (!name) return res.status(400).json({ error: 'Full name is required' });
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Valid email is required' });

    const collision = db
      .prepare('SELECT id FROM users WHERE email = ? AND id != ?')
      .get(email, req.userId);
    if (collision) {
      return res.status(409).json({ error: 'Another account is already using that email' });
    }

    const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    const nextAvatar = avatarUrl || current.avatar_url;
    const nextTarget = Number.isFinite(monthlyTarget) && monthlyTarget > 0 ? monthlyTarget : current.monthly_target;

    db.prepare('UPDATE users SET name = ?, email = ?, avatar_url = ?, monthly_target = ? WHERE id = ?').run(
      name,
      email,
      nextAvatar,
      nextTarget,
      req.userId
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    return res.json({ user: publicUser(updated) });
  });

  router.put('/password', auth, (req, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    if (!verifyPassword(currentPassword, user.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword(newPassword),
      req.userId
    );
    return res.json({ ok: true });
  });

  return router;
}
