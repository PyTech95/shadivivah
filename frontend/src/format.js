// Display helpers shared across pages.

export function cmToFeet(cm) {
  if (!cm) return '';
  const totalInches = Math.round(cm / 2.54);
  return `${Math.floor(totalInches / 12)} ft ${totalInches % 12} in`;
}

export function heightOptions(meta) {
  const lo = meta?.masters?.height_min_cm || 137;
  const hi = meta?.masters?.height_max_cm || 213;
  const seen = new Set();
  const out = [];
  for (let cm = lo; cm <= hi; cm += 1) {
    const label = cmToFeet(cm);
    if (!seen.has(label)) { seen.add(label); out.push({ value: cm, label: `${label} (${cm} cm)` }); }
  }
  return out;
}

export function incomeLabel(code, meta) {
  if (code === null || code === undefined || code === '') return '';
  const band = (meta?.masters?.income_bands || []).find((b) => b.code === Number(code));
  return band ? band.label : '';
}

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

export function timeAgo(iso) {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 90) return 'just now';
  if (diff < 3600) return `${Math.round(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)} hr ago`;
  const days = Math.round(diff / 86400);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return formatDate(iso);
}

export function durationLabel(days) {
  if (!days) return 'No expiry';
  if (days % 365 === 0) return days === 365 ? '12 months' : `${days / 365} years`;
  if (days % 30 === 0) return days === 30 ? '1 month' : `${days / 30} months`;
  return `${days} days`;
}

export const brideOrGroom = (gender) => (gender === 'female' ? 'Bride' : 'Groom');

export function daysLeft(iso) {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
}
