// Shared building blocks: icons, photo frame, profile cards, form controls, modal, header, footer.
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api, photoUrl } from './api';
import { useApp } from './app';
import { brideOrGroom, cmToFeet, timeAgo } from './format';
import { IS_APP } from './platform';

/* ---------- icons ---------- */

const ICONS = {
  search: <><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />,
  star: <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2l-5-4.9 6.9-1z" />,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  check: <path d="M20 6L9 17l-5-5" />,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>,
  menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  x: <path d="M18 6L6 18M6 6l12 12" />,
  user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
  chat: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M22 6l-10 7L2 6" /></>,
  eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  filter: <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />,
  down: <path d="M6 9l6 6 6-6" />,
  right: <path d="M9 18l6-6-6-6" />,
  left: <path d="M15 18l-6-6 6-6" />,
  up: <path d="M18 15l-6-6-6 6" />,
  arrowl: <path d="M19 12H5M12 19l-7-7 7-7" />,
  arrowr: <path d="M5 12h14M12 5l7 7-7 7" />,
  spark: <path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />,
  bookmark: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />,
  send: <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></>,
  okc: <><circle cx="12" cy="12" r="9" /><path d="M8.4 12.3l2.4 2.4 4.8-5" /></>,
  minus: <path d="M6 12h12" />,
  crown: <path d="M3 18h18l1.5-10-5.5 4-5-7-5 7-5.5-4z" />,
  camera: <><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></>,
  flag: <><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><path d="M4 22v-7" /></>,
  ban: <><circle cx="12" cy="12" r="10" /><path d="M4.9 4.9l14.2 14.2" /></>,
  trash: <path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  download: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
  plus: <path d="M12 5v14M5 12h14" />,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  home: <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
  rupee: <path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10" />,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  book: <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />,
};

export function Icon({ name, size = 18 }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

/* ---------- photos, verified tick, match score, chips ---------- */

export const initialOf = (p) => ((p?.name || '').trim().charAt(0) || '?').toUpperCase();
const SAMPLE_TIP = 'Sample profile added to show how the site looks. Not a real member.';

// Green seal with a tick: the profile was checked and marked verified by the team.
export function VTick({ title = 'Verified by our team' }) {
  return (
    <span className="vtick" title={title} role="img" aria-label={title}>
      <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="none" d="M12 1.8l2.5 1.9 3.1-.3 1.1 2.9 2.6 1.7-.9 3 .9 3-2.6 1.7-1.1 2.9-3.1-.3L12 22.2l-2.5-1.9-3.1.3-1.1-2.9-2.6-1.7.9-3-.9-3 2.6-1.7 1.1-2.9 3.1.3z" />
        <path fill="none" d="M8.3 12.2l2.5 2.5 4.9-5.1" />
      </svg>
    </span>
  );
}

export function MatchPill({ value, label = 'Match' }) {
  if (value === undefined || value === null) return null;
  return <span className="mpill">{value}% {label}</span>;
}

// A choice people switch on and off.
export function Chip({ on, onClick, children }) {
  return (
    <button type="button" className={`vchip${on ? ' on' : ''}`} aria-pressed={!!on} onClick={onClick}>
      {on && <Icon name="check" size={14} />}{children}
    </button>
  );
}

// The picture area of a large card: the photo, or the first letter of the name on a soft tint.
export function CardPhoto({ p }) {
  return (
    <>
      {p.photo
        ? <img src={photoUrl(p.photo)} alt={`Photo of ${p.name}`} loading="lazy" />
        : <span className="photo-initial" aria-hidden="true">{initialOf(p)}</span>}
      {!p.photo && p.photo_locked && <span className="photo-lock"><Icon name="lock" size={12} /> Photo protected</span>}
      {p.is_sample && <span className="badge badge-sample on-photo" title={SAMPLE_TIP}>Sample</span>}
    </>
  );
}

export function Photo({ p, size = 'md', photoId }) {
  const id = photoId !== undefined ? photoId : p?.photo;
  return (
    <div className={`photo photo-${size} ${p?.gender === 'female' ? 'photo-f' : 'photo-m'}`}>
      {id
        ? <img src={photoUrl(id)} alt={p?.name ? `Photo of ${p.name}` : 'Profile photo'} loading="lazy" />
        : <span className="photo-initial" aria-hidden="true">{initialOf(p)}</span>}
      {!id && p?.photo_locked && <span className="photo-lock"><Icon name="lock" size={12} /> Photo protected</span>}
    </div>
  );
}

/* ---------- badges and profile cards ---------- */

export function Badges({ p }) {
  return (
    <span className="badges">
      {p.verified && <span className="badge badge-verified"><Icon name="shield" size={13} /> Verified</span>}
      {p.premium && <span className="badge badge-premium"><Icon name="crown" size={13} /> Premium</span>}
      {p.is_sample && <span className="badge badge-sample" title={SAMPLE_TIP}>Sample</span>}
    </span>
  );
}

export function facts(p) {
  return [
    [p.age ? `${p.age} yrs` : null, cmToFeet(p.height_cm) || null].filter(Boolean).join(', '),
    [p.religion, p.caste].filter(Boolean).join(', '),
    p.mother_tongue,
    p.education,
    p.profession,
    [p.city, p.state].filter(Boolean).join(', '),
  ].filter(Boolean);
}

export function ProfileTile({ p }) {
  const f = facts(p);
  return (
    <Link to={`/profile/${p.id}`} className="tile">
      <Photo p={p} size="tile" />
      <div className="tile-body">
        <div className="tile-name">{p.name}</div>
        <div className="tile-line">{f[0]}</div>
        <div className="tile-line">{f[1]}</div>
        <div className="tile-line">{[p.profession, p.city].filter(Boolean).join(', ')}</div>
        {p.match_percent !== undefined && <div className="tile-match">{p.match_percent}% match</div>}
        <Badges p={p} />
      </div>
    </Link>
  );
}

export function MatchCard({ p, shortlisted, onShortlist, sent, onInterest, actions = true, style }) {
  const to = `/profile/${p.id}`;
  return (
    <article className="mcard" style={style}>
      <Link to={to} className={`mcard-photo${p.gender === 'male' ? ' m' : ''}`} aria-label={`Open profile of ${p.name}`}><CardPhoto p={p} /></Link>
      <div className="mcard-body">
        <div className="mcard-top">
          <div style={{ minWidth: 0 }}>
            <Link to={to} className="mcard-name">{p.name}{p.age ? `, ${p.age}` : ''}</Link>{p.verified && <VTick />}
          </div>
          <MatchPill value={p.match_percent} />
        </div>
        <div className="muted">{[p.profession, p.city, cmToFeet(p.height_cm)].filter(Boolean).join(' \u2022 ')}</div>
        {p.prompt ? <p className="mcard-quote">"{p.prompt}"</p> : (p.about_short ? <p className="mcard-quote">{p.about_short}</p> : null)}
        <div className="tags">{(p.lifestyle || []).slice(0, 3).map((t) => <span className="tag" key={t}>{t}</span>)}</div>
      </div>
      {actions && (
        <div className="mcard-foot">
          <button type="button" className={`round-btn${shortlisted ? ' on' : ''}`} aria-pressed={!!shortlisted} onClick={onShortlist}
            aria-label={shortlisted ? `Remove ${p.name} from shortlist` : `Shortlist ${p.name}`}><Icon name="bookmark" /></button>
          <button type="button" className="btn btn-primary" disabled={sent} onClick={onInterest}>
            <Icon name="heart" /> {sent ? 'Interest sent' : 'Send interest'}
          </button>
        </div>
      )}
    </article>
  );
}

export function ProfileRow({ p, children }) {
  const f = facts(p);
  return (
    <article className="prow">
      <Link to={`/profile/${p.id}`} className="prow-photo" aria-label={`Open profile of ${p.name}`}><Photo p={p} size="row" /></Link>
      <div className="prow-main">
        <div className="prow-head">
          <Link to={`/profile/${p.id}`} className="prow-name">{p.name}</Link>
          <span className="prow-id">{p.profile_id}</span>
          <Badges p={p} />
        </div>
        <ul className="prow-facts">{f.map((x) => <li key={x}>{x}</li>)}</ul>
        {p.about_short && <p className="prow-about">{p.about_short}{p.about_short.length >= 160 ? '…' : ''}</p>}
        <div className="prow-foot">
          <span className="muted small">{brideOrGroom(p.gender)}{p.last_active ? `, active ${timeAgo(p.last_active)}` : ''}</span>
          <div className="prow-actions">{children}</div>
        </div>
      </div>
    </article>
  );
}

/* ---------- form controls ---------- */

export function Field({ label, hint, children, wide }) {
  return (
    <label className={`field${wide ? ' field-wide' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Select({ value, onChange, options, placeholder, ...rest }) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {(options || []).map((o) => {
        const opt = typeof o === 'object' ? o : { value: o, label: o };
        return <option key={opt.value} value={opt.value}>{opt.label}</option>;
      })}
    </select>
  );
}

export function Segmented({ value, onChange, options, label }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.value} className={value === o.value ? 'on' : ''} aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function CheckList({ options, values, onChange, limit = 6 }) {
  const [open, setOpen] = useState(false);
  const selected = values || [];
  const shown = open ? options : options.slice(0, limit);
  const hiddenSelected = open ? [] : options.slice(limit).filter((o) => selected.includes(o));
  const toggle = (o) => onChange(selected.includes(o) ? selected.filter((x) => x !== o) : [...selected, o]);
  return (
    <div className="checklist">
      {[...shown, ...hiddenSelected].map((o) => (
        <label key={o} className="check">
          <input type="checkbox" checked={selected.includes(o)} onChange={() => toggle(o)} />
          <span>{o}</span>
        </label>
      ))}
      {options.length > limit && (
        <button type="button" className="link-btn" onClick={() => setOpen(!open)}>
          {open ? 'Show fewer' : `Show all ${options.length}`}
        </button>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

/* ---------- feedback ---------- */

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ title, children, yesLabel = 'Confirm', danger, onYes, onClose }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      <div>{children}</div>
      <div className="row-end">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={busy}
          onClick={async () => { setBusy(true); await onYes(); setBusy(false); }}>{yesLabel}</button>
      </div>
    </Modal>
  );
}

export function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>)}
    </div>
  );
}

export function UpgradePrompt() {
  const { paywall, setPaywall, site } = useApp();
  const navigate = useNavigate();
  if (!paywall) return null;
  const titles = {
    view_limit: `You have used your ${site.free_profile_views} free profile views`,
    interest_limit: 'Daily interest limit reached',
    premium_required: 'Contact details need a paid plan',
    contacts_used: 'Contact views used up',
    chat_locked: 'Chat needs a paid plan',
  };
  return (
    <Modal title={titles[paywall.code] || 'Upgrade your membership'} onClose={() => setPaywall(null)}>
      <p>{paywall.message}</p>
      <ul className="ticks">
        <li><Icon name="check" size={16} /> Open as many profiles as you like</li>
        <li><Icon name="check" size={16} /> See mobile numbers and email of matches</li>
        <li><Icon name="check" size={16} /> Chat once an interest is accepted</li>
      </ul>
      <div className="row-end">
        <button type="button" className="btn btn-ghost" onClick={() => setPaywall(null)}>Not now</button>
        <button type="button" className="btn btn-primary" onClick={() => { setPaywall(null); navigate('/plans'); }}>See membership plans</button>
      </div>
    </Modal>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <div className="empty-body">{children}</div>}
    </div>
  );
}

export function Loading({ label = 'Loading' }) {
  return <div className="loading" role="status"><span className="spinner" aria-hidden="true" /> {label}…</div>;
}

export function Pager({ page, pages, onPage }) {
  if (!pages || pages <= 1) return null;
  const nums = [];
  for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i += 1) nums.push(i);
  return (
    <nav className="pager" aria-label="Pages">
      <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      {nums[0] > 1 && <span className="muted">…</span>}
      {nums.map((n) => (
        <button type="button" key={n} className={`pager-num${n === page ? ' on' : ''}`} aria-current={n === page ? 'page' : undefined}
          onClick={() => onPage(n)}>{n}</button>
      ))}
      {nums[nums.length - 1] < pages && <span className="muted">…</span>}
      <button type="button" className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

/* ---------- interest button (used on search rows and the profile page) ---------- */

export function useInterest() {
  const { user, toast, handleLimit } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  return async (profileId, onDone) => {
    if (!user) { navigate('/login', { state: { from: location.pathname + location.search } }); return; }
    try {
      const r = await api('/interests', { method: 'POST', body: { to: profileId } });
      toast('Interest sent');
      if (onDone) onDone(r);
    } catch (e) {
      if (!handleLimit(e)) toast(e.message, 'err');
    }
  };
}

/* ---------- route guard ---------- */

export function RequireAuth({ children, admin }) {
  const { user, ready } = useApp();
  const location = useLocation();
  if (!ready) return <div className="wrap section"><Loading /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

/* ---------- header ---------- */

function Notifications() {
  const { user, refresh } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const ref = useRef(null);
  const navigate = useNavigate();
  const unread = user?.counts?.unread_notifications || 0;

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      try {
        const r = await api('/me/notifications');
        setItems(r.items);
        if (unread) { await api('/me/notifications/read', { method: 'POST' }); refresh(); }
      } catch { setItems([]); }
    }
  };

  return (
    <div className="menu-wrap" ref={ref}>
      <button type="button" className="icon-btn bell" onClick={toggle} aria-label={`Notifications${unread ? `, ${unread} new` : ''}`} aria-expanded={open}>
        <Icon name="bell" />{unread > 0 && <span className="dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="menu menu-notes">
          <div className="menu-title">Notifications</div>
          {items === null && <div className="menu-empty">Loading…</div>}
          {items && items.length === 0 && <div className="menu-empty">Nothing new yet.</div>}
          {items && items.map((n) => (
            <button type="button" key={n.id} className={`note${n.read ? '' : ' unread'}`}
              onClick={() => { setOpen(false); if (n.link) navigate(n.link); }}>
              <span>{n.text}</span>
              <span className="muted small">{timeAgo(n.created_at)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- app shell: top bar and bottom tabs (the Android / iOS build) ---------- */

// Screens that have their own bottom tab. Every other screen shows a back arrow in the app bar.
const TAB_ROOTS = ['/', '/search', '/plans', '/login', '/my', '/my/matches', '/my/interests', '/admin'];

function AppBar() {
  const { user, site, offline, waking } = useApp();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const deep = !TAB_ROOTS.includes(pathname);
  const back = () => { if (window.history.state && window.history.state.idx > 0) navigate(-1); else navigate('/'); };
  return (
    <header className="site-header app-bar">
      {offline && <div className="offline-bar">Cannot reach the server. Check your internet connection. Trying again…</div>}
      {!offline && waking && <div className="offline-bar waking-bar">Connecting to the server. The first load can take up to a minute.</div>}
      <div className="wrap header-row">
        {deep && <button type="button" className="icon-btn app-back" onClick={back} aria-label="Back"><Icon name="left" size={22} /></button>}
        <Link to="/" className="brand" aria-label={`${site.site_name} home`}>
          <span className="brand-hi">शादीविवाह</span><span className="brand-en">.com</span>
        </Link>
        <div className="header-right">
          {!user && pathname !== '/register' && <Link to="/register" className="btn btn-primary btn-sm">Register free</Link>}
          {user && <Notifications />}
        </div>
      </div>
    </header>
  );
}

export function AppTabs() {
  const { user } = useApp();
  const { pathname } = useLocation();
  const c = user?.counts || {};
  let tabs;
  if (!user) tabs = [['home', '/', 'home', 'Home'], ['search', '/search', 'search', 'Discover'], ['plans', '/plans', 'crown', 'Plans'], ['account', '/login', 'user', 'Log in']];
  else if (user.role === 'admin') tabs = [['home', '/', 'home', 'Home'], ['search', '/search', 'search', 'Discover'], ['admin', '/admin', 'shield', 'Admin']];
  else {
    tabs = [
      ['home', '/', 'home', 'Home'], ['search', '/search', 'search', 'Discover'], ['matches', '/my/matches', 'heart', 'Matches'],
      ['inbox', '/my/messages', 'mail', 'Inbox', (c.interests_pending || 0) + (c.unread_messages || 0)], ['me', '/my', 'user', 'Me'],
    ];
  }
  const active = pathname.startsWith('/admin') ? 'admin'
    : pathname === '/my/matches' ? 'matches'
      : pathname === '/my/interests' || pathname === '/my/messages' ? 'inbox'
        : pathname.startsWith('/my') ? 'me'
          : pathname === '/search' || pathname.startsWith('/profile/') ? 'search'
            : pathname === '/plans' ? 'plans'
              : pathname === '/login' || pathname === '/register' ? 'account'
                : pathname === '/' ? 'home' : '';
  return (
    <nav className="app-tabs" aria-label="App sections">
      {tabs.map(([key, to, icon, label, count]) => (
        <Link key={key} to={to} className={active === key ? 'on' : ''} aria-current={active === key ? 'page' : undefined}>
          <span className="app-tab-icon"><Icon name={icon} size={23} />{count > 0 && <b>{count > 99 ? '99+' : count}</b>}</span>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function Header() {
  return IS_APP ? <AppBar /> : <SiteHeader />;
}

function SiteHeader() {
  const { user, logout, site, offline } = useApp();
  const [menu, setMenu] = useState(false);
  const [nav, setNav] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => { setMenu(false); setNav(false); }, [location.pathname]);
  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setMenu(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  const isAdmin = user?.role === 'admin';
  const free = user && !isAdmin && !user.views.unlimited;

  return (
    <header className="site-header">
      {offline && <div className="offline-bar">Cannot reach the server. Check that the backend is running, then reload.</div>}
      <div className="wrap header-row">
        <Link to="/" className="brand" aria-label={`${site.site_name} home`}>
          <span className="brand-hi">शादीविवाह</span><span className="brand-en">.com</span>
        </Link>
        <button type="button" className="icon-btn nav-toggle" onClick={() => setNav(!nav)} aria-label="Menu" aria-expanded={nav}>
          <Icon name={nav ? 'x' : 'menu'} size={22} />
        </button>
        <nav className={`main-nav${nav ? ' open' : ''}`} aria-label="Main">
          <NavLink to="/search">Discover</NavLink>
          {user && !isAdmin && <NavLink to="/my/matches">Matches</NavLink>}
          {user && !isAdmin && <NavLink to="/my/messages">Inbox</NavLink>}
          <NavLink to="/plans">Membership</NavLink>
          <NavLink to="/stories">Stories</NavLink>
          <NavLink to="/safety">Safety</NavLink>
          {!user && <NavLink to="/login" className="only-mobile">Log in</NavLink>}
          {!user && <NavLink to="/register" className="only-mobile">Start free profile</NavLink>}
        </nav>
        <div className="header-right">
          {!user && <Link to="/login" className="btn btn-ghost btn-sm hide-mobile">Log in</Link>}
          {!user && <Link to="/register" className="btn btn-primary btn-sm hide-mobile">Start free profile</Link>}
          {free && (
            <Link to="/plans" className="views-pill hide-mobile" title="Free profile views used">
              <Icon name="eye" size={14} /> {Math.min(user.views.used, user.views.limit)} of {user.views.limit} free views used
            </Link>
          )}
          {user && <Notifications />}
          {user && (
            <div className="menu-wrap" ref={ref}>
              <button type="button" className="user-btn" onClick={() => setMenu(!menu)} aria-expanded={menu}>
                <span className="avatar">{(user.name || 'U').slice(0, 1)}</span>
                <span className="hide-mobile">{(user.name || '').split(' ')[0]}</span>
                <Icon name="down" size={14} />
              </button>
              {menu && (
                <div className="menu">
                  {isAdmin ? (
                    <Link to="/admin">Admin panel</Link>
                  ) : (
                    <>
                      <div className="menu-title">{user.profile_id}</div>
                      <Link to="/my">Dashboard</Link>
                      <Link to="/my/profile">Edit profile</Link>
                      <Link to="/my/interests">Interests{user.counts.interests_pending ? ` (${user.counts.interests_pending})` : ''}</Link>
                      <Link to="/my/messages">Messages{user.counts.unread_messages ? ` (${user.counts.unread_messages})` : ''}</Link>
                      <Link to="/my/membership">Membership</Link>
                      <Link to="/my/settings">Settings</Link>
                    </>
                  )}
                  <button type="button" onClick={() => { logout(); navigate('/'); }}><Icon name="logout" size={15} /> Log out</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/* ---------- footer ---------- */

export function Footer() {
  const { site } = useApp();
  return (
    <footer className="site-footer">
      <div className="wrap footer-top">
        <div>
          <div className="brand"><span className="brand-hi">शादीविवाह</span><span className="brand-en">.com</span></div>
          <p>Modern matches, timeless roots.</p>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <Link to="/search">Discover</Link>
          <Link to="/plans">Membership</Link>
          <Link to="/stories">Success stories</Link>
          <Link to="/safety">Safety</Link>
          <Link to="/about">About</Link>
          <Link to="/help">Help</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </nav>
      </div>
      <div className="wrap footer-base">
        <span>© {new Date().getFullYear()} {site.site_name}. All rights reserved.</span>
        {site.support_phone && <span><Icon name="phone" size={14} /> {site.support_phone}</span>}
        {site.support_email && <span><Icon name="mail" size={14} /> {site.support_email}</span>}
        {site.instagram_url && <span><Icon name="camera" size={14} /> <a href={site.instagram_url} target="_blank" rel="noopener noreferrer">Instagram</a></span>}
      </div>
    </footer>
  );
}
