const TOKEN_KEY = 'pennywise_token';

/** Read saved JWT token from localStorage. */
export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

/** Persist or clear JWT token in localStorage. */
export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

/** Call a JSON API endpoint with automatic Bearer auth header and error extraction. */
export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  const token = getStoredToken();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    signal,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
    setStoredToken('');
    window.dispatchEvent(new CustomEvent('pennywise:unauthorized'));
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

/** Trigger an authenticated CSV export download from the backend. */
export async function downloadTransactionsCsv(query = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== 'all') params.set(k, v);
  });
  const qs = params.toString();
  const token = getStoredToken();
  const res = await fetch(`/api/transactions/export${qs ? `?${qs}` : ''}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Failed to export CSV');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pennywise-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
