# Pennywise

Full-stack personal expense tracker built with **React + Vite + Tailwind CSS** on the frontend and **Express + SQLite (`node:sqlite`)** on the backend.

## Features
- **Authentication**: Sign In and Create Account pages with scrypt password hashing, JWT sessions, and a one-click demo account (`alex@pennywise.io` / `pennywise123`).
- **Dashboard**: Live KPI cards (YTD total, monthly spend vs. prior month, today's spend, transaction count), 6-month bar chart, category donut chart, cumulative spending trend line, recent activity feed, and recent transactions table.
- **Transactions**: Full search, category filter, date range filter, sorting, pagination, loading skeleton state, empty state, CSV export, and Add/Edit/Delete expense modals.
- **Categories**: 8 expense categories with live monthly spend, transaction counts, budget utilization progress bars, and editable monthly budgets.
- **Reports**: Period selector (`Last 3 Months`, `Prior 3 Months`, `Rolling 12 Months`), summary metrics, monthly statement breakdown, and CSV export.
- **Profile / Settings**: Update full name, email, avatar, monthly spending target, and account password.

## Running Locally

```powershell
# Development (API on :3001 + Vite dev server on :5173)
npm.cmd run dev

# Production build & start (serves built client + API on :3001)
npm.cmd run build
npm.cmd start

# Run backend API integration tests
npm.cmd run test:api
```
