// Small fetch wrapper for the ShadiVivah API.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const KEY = 'sv_token';

export function getToken() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } catch { /* storage not available: the session lasts until the tab closes */ }
}

function errorFrom(status, data) {
  const d = data && data.detail;
  let message = 'Something went wrong. Try again.';
  let code = null;
  if (typeof d === 'string') message = d;
  else if (Array.isArray(d)) message = 'Check the details you entered and try again.';
  else if (d && typeof d === 'object') { message = d.message || message; code = d.code || null; }
  else if (status === 0) message = 'Cannot reach the server. Check your internet connection.';
  const err = new Error(message);
  err.status = status;
  err.code = code;
  err.data = d;
  return err;
}

export async function api(path, { method = 'GET', body, form, blob } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, { method, headers, body: payload });
  } catch {
    throw errorFrom(0, null);
  }
  if (blob && res.ok) return res.blob();
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw errorFrom(res.status, data);
  return data;
}

export const photoUrl = (id) => (id ? `${BASE}/api/photos/${id}` : null);
export const siteImageUrl = (id) => (id ? `${BASE}/api/site-images/${id}` : null);

// Build a query string where arrays become repeated keys: religion=Hindu&religion=Sikh
export function toQuery(params) {
  const q = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (Array.isArray(v)) v.forEach((x) => x !== '' && x != null && q.append(k, x));
    else if (v !== '' && v != null && v !== false) q.set(k, v);
  });
  return q.toString();
}
