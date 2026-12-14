import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createDatabase } from './db.js';
import { createApp } from './index.js';

async function startTestServer(dbPath = ':memory:') {
  const db = createDatabase(dbPath);
  const app = createApp(db);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          db.close();
          resolve();
        });
      }),
  };
}

async function api(baseUrl, urlPath, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, data: json, headers: res.headers };
}

test('INR demo seed, dashboard KPIs, transactions CRUD, filter/sort, CSV export, categories & reports', async () => {
  const srv = await startTestServer();
  try {
    // 1. Unauthenticated requests are rejected
    const unauth = await api(srv.baseUrl, '/api/dashboard');
    assert.equal(unauth.status, 401);

    // 2. Login with seeded demo account
    const loginRes = await api(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@pennywise.io', password: 'pennywise123' },
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.data.token);
    assert.equal(loginRes.data.user.name, 'Alex Morgan');
    assert.equal(loginRes.data.user.monthlyTarget, 40000);
    const token = loginRes.data.token;

    // 3. Dashboard summary reflects live seeded INR records
    const dashBefore = await api(srv.baseUrl, '/api/dashboard', { token });
    assert.equal(dashBefore.status, 200);
    assert.equal(dashBefore.data.kpis.todayCount, 3);
    assert.equal(dashBefore.data.kpis.todayTotal, 1322.5);
    assert.equal(dashBefore.data.kpis.thisMonthTotal, 34285);
    assert.equal(dashBefore.data.monthlyTarget, 40000);
    assert.equal(dashBefore.data.monthlySeries.length, 6);

    // 4. Add expense for today & verify Dashboard KPI updates
    const today = new Date().toISOString().slice(0, 10);
    const createRes = await api(srv.baseUrl, '/api/transactions', {
      method: 'POST',
      token,
      body: {
        title: 'Zepto Fresh Order',
        amount: 450.25,
        category: 'Food',
        date: today,
        paymentMethod: 'UPI (GPay)',
        notes: 'Fruits and snacks',
      },
    });
    assert.equal(createRes.status, 201);
    const txId = createRes.data.transaction.id;

    const dashAfterAdd = await api(srv.baseUrl, '/api/dashboard', { token });
    assert.equal(dashAfterAdd.data.kpis.todayCount, 4);
    assert.equal(dashAfterAdd.data.kpis.todayTotal, 1772.75);
    assert.equal(dashAfterAdd.data.kpis.thisMonthTotal, 34735.25);

    // 5. Edit expense
    const updateRes = await api(srv.baseUrl, `/api/transactions/${txId}`, {
      method: 'PUT',
      token,
      body: { title: 'Zepto Fresh Updated', amount: 600 },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.transaction.title, 'Zepto Fresh Updated');
    assert.equal(updateRes.data.transaction.amount, 600);

    // 6. Search, category filter, date filter, and sorting
    const searchRes = await api(srv.baseUrl, '/api/transactions?search=Zepto&category=Food&dateRange=today', { token });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.total, 1);

    const sortDesc = await api(srv.baseUrl, '/api/transactions?sort=amount-desc&limit=5', { token });
    assert.equal(sortDesc.status, 200);
    assert.ok(sortDesc.data.transactions[0].amount >= sortDesc.data.transactions[1].amount);

    const sortAsc = await api(srv.baseUrl, '/api/transactions?sort=amount-asc&limit=5', { token });
    assert.equal(sortAsc.status, 200);
    assert.ok(sortAsc.data.transactions[0].amount <= sortAsc.data.transactions[1].amount);

    // 7. CSV export uses INR header and includes updated item
    const csvRes = await api(srv.baseUrl, '/api/transactions/export?search=Zepto', { token });
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.data, /Amount \(INR\)/);
    assert.match(csvRes.data, /Zepto Fresh Updated/);

    // 8. Delete expense & verify KPIs revert
    const delRes = await api(srv.baseUrl, `/api/transactions/${txId}`, {
      method: 'DELETE',
      token,
    });
    assert.equal(delRes.status, 200);

    const dashAfterDel = await api(srv.baseUrl, '/api/dashboard', { token });
    assert.equal(dashAfterDel.data.kpis.todayCount, 3);
    assert.equal(dashAfterDel.data.kpis.todayTotal, 1322.5);

    // 9. Categories & budget update
    const catsRes = await api(srv.baseUrl, '/api/categories', { token });
    assert.equal(catsRes.status, 200);
    assert.equal(catsRes.data.categories.length, 8);
    const foodCat = catsRes.data.categories.find((c) => c.name === 'Food');
    assert.equal(foodCat.budget, 12000);
    assert.equal(foodCat.spent, 8107.5);

    const budgetRes = await api(srv.baseUrl, `/api/categories/${foodCat.id}`, {
      method: 'PUT',
      token,
      body: { budget: 15000 },
    });
    assert.equal(budgetRes.status, 200);
    assert.equal(budgetRes.data.category.budget, 15000);

    // 10. Reports calculations
    const repRecent = await api(srv.baseUrl, '/api/reports?period=recent-q', { token });
    assert.equal(repRecent.status, 200);
    assert.equal(repRecent.data.months.length, 3);
    assert.equal(repRecent.data.summary.periodTotal, 113514);

    const repYear = await api(srv.baseUrl, '/api/reports?period=year', { token });
    assert.equal(repYear.status, 200);
    assert.equal(repYear.data.months.length, 12);
  } finally {
    await srv.close();
  }
});

test('Registration, profile updates, password changes, user isolation, and SQLite restart persistence', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pennywise-test-'));
  const dbPath = path.join(tempDir, 'test.db');

  let srv = await startTestServer(dbPath);
  let userToken = '';
  let userTxId = null;

  try {
    // 1. Register new user
    const regRes = await api(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Riya Verma', email: 'riya@example.in', password: 'secretpassword' },
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.data.user.password_hash, undefined);
    userToken = regRes.data.token;

    // 2. New user starts isolated with 0 transactions
    const riyaDash0 = await api(srv.baseUrl, '/api/dashboard', { token: userToken });
    assert.equal(riyaDash0.data.kpis.totalTransactionsAllTime, 0);
    assert.equal(riyaDash0.data.kpis.thisMonthTotal, 0);

    // 3. Add transaction as Riya
    const today = new Date().toISOString().slice(0, 10);
    const txRes = await api(srv.baseUrl, '/api/transactions', {
      method: 'POST',
      token: userToken,
      body: {
        title: 'Metro Smart Card',
        amount: 1250,
        category: 'Transportation',
        date: today,
        paymentMethod: 'UPI (GPay)',
      },
    });
    assert.equal(txRes.status, 201);
    userTxId = txRes.data.transaction.id;

    // 4. Demo user Alex cannot view, edit, or delete Riya's transaction
    const alexLogin = await api(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'alex@pennywise.io', password: 'pennywise123' },
    });
    const alexToken = alexLogin.data.token;

    const alexSearch = await api(srv.baseUrl, '/api/transactions?search=Metro Smart Card', { token: alexToken });
    assert.equal(alexSearch.data.total, 0);

    const crossEdit = await api(srv.baseUrl, `/api/transactions/${userTxId}`, {
      method: 'PUT',
      token: alexToken,
      body: { amount: 9999 },
    });
    assert.equal(crossEdit.status, 404);

    const crossDel = await api(srv.baseUrl, `/api/transactions/${userTxId}`, {
      method: 'DELETE',
      token: alexToken,
    });
    assert.equal(crossDel.status, 404);

    // 5. Update Riya's profile & monthly target
    const profRes = await api(srv.baseUrl, '/api/auth/profile', {
      method: 'PUT',
      token: userToken,
      body: { name: 'Riya S. Verma', email: 'riya@example.in', monthlyTarget: 55000 },
    });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.data.user.name, 'Riya S. Verma');
    assert.equal(profRes.data.user.monthlyTarget, 55000);

    // 6. Password change rejects wrong current password, succeeds with valid one
    const badPwRes = await api(srv.baseUrl, '/api/auth/password', {
      method: 'PUT',
      token: userToken,
      body: { currentPassword: 'wrongpassword', newPassword: 'newsecretpassword' },
    });
    assert.equal(badPwRes.status, 401);

    const pwRes = await api(srv.baseUrl, '/api/auth/password', {
      method: 'PUT',
      token: userToken,
      body: { currentPassword: 'secretpassword', newPassword: 'newsecretpassword' },
    });
    assert.equal(pwRes.status, 200);
  } finally {
    await srv.close();
  }

  // 7. Restart server against same SQLite file & verify full persistence
  srv = await startTestServer(dbPath);
  try {
    const oldLogin = await api(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'riya@example.in', password: 'secretpassword' },
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await api(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'riya@example.in', password: 'newsecretpassword' },
    });
    assert.equal(newLogin.status, 200);
    assert.equal(newLogin.data.user.name, 'Riya S. Verma');
    assert.equal(newLogin.data.user.monthlyTarget, 55000);

    const dashAfterRestart = await api(srv.baseUrl, '/api/dashboard', { token: newLogin.data.token });
    assert.equal(dashAfterRestart.data.kpis.todayTotal, 1250);
    assert.equal(dashAfterRestart.data.kpis.todayCount, 1);
    assert.equal(dashAfterRestart.data.recentTransactions[0].title, 'Metro Smart Card');
  } finally {
    await srv.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
