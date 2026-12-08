// Admin panel: dashboard, members, approvals, plans, payments, reports, stories, testimonials, enquiries, settings.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, siteImageUrl, toQuery } from '../api';
import { useApp } from '../app';
import { IS_APP } from '../platform';
import { Confirm, Empty, Field, Icon, Loading, Modal, Pager, Photo, Select, Toggle } from '../components';
import { cmToFeet, durationLabel, formatDate, incomeLabel, inr, timeAgo } from '../format';
import { shrink } from '../image';

const STATUS_PILL = { active: 'pill-good', pending: 'pill-warn', rejected: 'pill-bad', blocked: 'pill-bad' };
const StatusPill = ({ status }) => <span className={`pill ${STATUS_PILL[status] || ''}`}>{status ? status[0].toUpperCase() + status.slice(1) : ''}</span>;
const GATEWAY = { razorpay: 'Online (Razorpay)', manual: 'Offline, by admin', test: 'Test payment' };

/* ---------- dashboard ---------- */

function Overview() {
  const [s, setS] = useState(null);
  useEffect(() => { api('/admin/stats').then(setS).catch(() => {}); }, []);
  if (!s) return <Loading />;
  const max = Math.max(1, ...s.registrations.map((d) => d.count));
  const day = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const total = Math.max(1, s.total_members);
  return (
    <>
      <h1 className="page-title">Dashboard</h1>
      <div className="stats">
        <Link to="/admin/members" className="stat"><span className="stat-num">{s.total_members}</span><span className="stat-label">Total members</span></Link>
        <div className="stat"><span className="stat-num">{s.new_today}</span><span className="stat-label">Registered today ({s.new_week} this week)</span></div>
        <Link to="/admin/approvals" className={`stat${s.pending_approvals ? ' stat-alert' : ''}`}><span className="stat-num">{s.pending_approvals}</span><span className="stat-label">Waiting for approval</span></Link>
        <Link to="/admin/members?plan=paid" className="stat"><span className="stat-num">{s.paid_members}</span><span className="stat-label">Paid members</span></Link>
        <Link to="/admin/payments" className="stat"><span className="stat-num">{inr(s.revenue_month)}</span><span className="stat-label">Revenue this month ({inr(s.revenue_total)} in all)</span></Link>
        <Link to="/admin/reports" className={`stat${s.open_reports ? ' stat-alert' : ''}`}><span className="stat-num">{s.open_reports}</span><span className="stat-label">Open reports</span></Link>
        <Link to="/admin/enquiries" className={`stat${s.open_enquiries ? ' stat-alert' : ''}`}><span className="stat-num">{s.open_enquiries}</span><span className="stat-label">Open enquiries</span></Link>
        <div className="stat"><span className="stat-num">{s.interests_accepted}</span><span className="stat-label">Interests accepted (of {s.interests_total} sent)</span></div>
      </div>

      {s.sample_profiles > 0 && (
        <div className="banner">
          <span>{s.sample_profiles} sample profiles are on the site and included in these numbers. Delete them before launch.</span>
          <Link to="/admin/settings" className="btn btn-ghost btn-sm">Manage sample profiles</Link>
        </div>
      )}

      <div className="card">
        <div className="card-head"><h2>New registrations, last 14 days</h2></div>
        <div className="bars" role="img" aria-label={`Registrations per day for the last 14 days, highest ${max}`}>
          {s.registrations.map((d) => (
            <div className="bar" key={d.date}>
              <span className="tip">{day(d.date)}: {d.count} {d.count === 1 ? 'registration' : 'registrations'}</span>
              <span style={{ height: `${(d.count / max) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="bar-labels">{s.registrations.map((d) => <span key={d.date}>{Number(d.date.slice(8))}</span>)}</div>
        <details style={{ marginTop: 10 }}>
          <summary className="small muted" style={{ cursor: 'pointer' }}>Show as table</summary>
          <div className="table-wrap" style={{ marginTop: 8 }}>
            <table className="table"><thead><tr><th>Date</th><th className="num">Registrations</th></tr></thead>
              <tbody>{s.registrations.map((d) => <tr key={d.date}><td>{day(d.date)}</td><td className="num">{d.count}</td></tr>)}</tbody></table>
          </div>
        </details>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-head"><h2>Brides and grooms</h2></div>
          <div className="hbars">
            {[['Brides', s.gender.female], ['Grooms', s.gender.male]].map(([label, n]) => (
              <div className="hbar" key={label}><span>{label}</span><div className="track"><span style={{ width: `${(n / total) * 100}%` }} /></div><span className="val">{n}</span></div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h2>Members by plan</h2></div>
          <div className="hbars">
            {Object.entries(s.plans).sort((a, b) => b[1] - a[1]).map(([label, n]) => (
              <div className="hbar" key={label}><span>{label}</span><div className="track"><span style={{ width: `${(n / total) * 100}%` }} /></div><span className="val">{n}</span></div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h2>Latest registrations</h2><Link to="/admin/members">All members</Link></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Member</th><th>Bride / groom</th><th>City</th><th>Status</th><th>Registered</th></tr></thead>
            <tbody>
              {s.recent.map((m) => (
                <tr key={m.id}><td><strong>{m.name}</strong> <span className="muted small">{m.profile_id}</span></td><td>{m.gender === 'female' ? 'Bride' : 'Groom'}, {m.age}</td>
                  <td>{m.city}</td><td><StatusPill status={m.status} /></td><td>{timeAgo(m.created_at)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

/* ---------- member detail ---------- */

function MemberModal({ id, onClose, onChanged }) {
  const { meta, toast } = useApp();
  const [d, setD] = useState(null);
  const [plans, setPlans] = useState([]);
  const [grant, setGrant] = useState({ plan_code: '', amount: '', note: '' });
  const [reason, setReason] = useState('');
  const [temp, setTemp] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const load = useCallback(() => {
    api(`/admin/members/${id}`).then(setD).catch((e) => { toast(e.message, 'err'); closeRef.current(); });
  }, [id, toast]);
  useEffect(() => { load(); api('/admin/plans').then((r) => setPlans(r.items)).catch(() => {}); }, [load]);

  const patch = async (body, text) => {
    try { await api(`/admin/members/${id}`, { method: 'PATCH', body }); toast(text); load(); onChanged(); } catch (e) { toast(e.message, 'err'); }
  };
  const activate = async (e) => {
    e.preventDefault();
    try {
      await api(`/admin/members/${id}/membership`, { method: 'POST', body: grant });
      toast(grant.plan_code === 'free' ? 'Moved to the free plan' : 'Plan activated');
      setGrant({ plan_code: '', amount: '', note: '' }); load(); onChanged();
    } catch (err) { toast(err.message, 'err'); }
  };
  const reset = async () => {
    try { const r = await api(`/admin/members/${id}/reset-password`, { method: 'POST' }); setTemp(r.temporary_password); } catch (e) { toast(e.message, 'err'); }
  };
  const photoInput = useRef(null);
  const addPhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const form = new FormData();
      form.append('file', await shrink(file), 'photo.jpg');
      await api(`/admin/members/${id}/photos`, { method: 'POST', form });
      toast('Photo added'); load(); onChanged();
    } catch (err) { toast(err.message, 'err'); }
  };
  const removePhoto = async (pid) => {
    try { await api(`/admin/members/${id}/photos/${pid}`, { method: 'DELETE' }); toast('Photo removed'); load(); } catch (e) { toast(e.message, 'err'); }
  };
  const remove = async () => {
    try { await api(`/admin/members/${id}`, { method: 'DELETE' }); toast('Member deleted'); onChanged(); onClose(); } catch (e) { toast(e.message, 'err'); }
  };

  if (!d) return <Modal title="Member" onClose={onClose} wide><Loading /></Modal>;
  const m = d.member;
  const p = d.profile;
  const rows = [
    ['Email', m.email], ['Mobile', m.mobile], ['Date of birth', formatDate(d.dob)], ['Height', cmToFeet(p.height_cm)],
    ['Marital status', p.marital_status], ['Religion', [p.religion, p.caste].filter(Boolean).join(', ')], ['Mother tongue', p.mother_tongue],
    ['Lives in', [p.city, p.state].filter(Boolean).join(', ')], ['Education', p.education], ['Profession', p.profession],
    ['Income', incomeLabel(p.annual_income, meta)], ['Profile for', p.profile_for], ['Registered', formatDate(m.created_at)],
    ['Last active', timeAgo(m.last_active)], ['Profile complete', `${m.completion}%`],
    ['Interests', `${d.interests_sent} sent, ${d.interests_received} received`], ['Reports against', String(d.reports_against)],
  ].filter(([, v]) => v);

  return (
    <Modal title={`${m.name} (${m.profile_id})`} onClose={onClose} wide>
      <div className="stack">
        <div className="row">
          <StatusPill status={m.status} />
          {m.verified && <span className="pill pill-good"><Icon name="shield" size={13} /> Verified</span>}
          <span className={`pill ${m.membership.paid ? 'pill-warn' : ''}`}>{m.membership.plan_name} plan{m.membership.paid ? ` till ${formatDate(m.membership.expires_at)}` : ''}</span>
          {m.is_sample && <span className="badge badge-sample">Sample</span>}
          {m.hidden && <span className="pill">Hidden from search</span>}
        </div>
        {m.status === 'rejected' && m.reject_reason && <div className="form-error">Rejected: {m.reject_reason}</div>}

        <div className="row">
          {m.status !== 'active' && <button type="button" className="btn btn-good btn-sm" onClick={() => patch({ status: 'active' }, m.status === 'blocked' ? 'Member unblocked' : 'Profile approved')}>{m.status === 'blocked' ? 'Unblock' : 'Approve profile'}</button>}
          {m.status !== 'blocked' && <button type="button" className="btn btn-danger btn-sm" onClick={() => patch({ status: 'blocked' }, 'Member blocked')}><Icon name="ban" size={15} /> Block</button>}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => patch({ verified: !m.verified }, m.verified ? 'Verified badge removed' : 'Marked as verified')}>{m.verified ? 'Remove verified badge' : 'Mark as verified'}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => patch({ featured: !m.featured }, m.featured ? 'No longer shown first' : 'Now shown first in search')}>{m.featured ? 'Stop showing first' : 'Show first in search'}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>Reset password</button>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}><Icon name="trash" size={15} /> Delete</button>
        </div>
        {temp && <div className="form-good">Temporary password: <strong style={{ userSelect: 'all' }}>{temp}</strong>. Share it with the member by phone. It is shown only once.</div>}

        {m.status !== 'rejected' && m.status !== 'blocked' && (
          <form className="row" onSubmit={(e) => { e.preventDefault(); patch({ status: 'rejected', reject_reason: reason }, 'Profile rejected'); setReason(''); }}>
            <input type="text" value={reason} placeholder="Reason, shown to the member" onChange={(e) => setReason(e.target.value)} style={{ flex: 1, minWidth: 200 }} aria-label="Reason for rejection" />
            <button type="submit" className="btn btn-ghost btn-sm">Reject profile</button>
          </form>
        )}

        <dl className="dl">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {p.about && <div><strong>About</strong><p className="about-text" style={{ marginTop: 4 }}>{p.about}</p></div>}

        <div>
          <div className="row-between">
            <strong>Photos</strong>
            <button type="button" className="btn btn-ghost btn-sm" disabled={p.photos.length >= 6} onClick={() => photoInput.current.click()}><Icon name="camera" size={15} /> Add photo for this member</button>
            <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="hide" onChange={addPhoto} aria-label="Choose a photo for this member" />
          </div>
          {p.photos.length === 0 && <p className="muted small" style={{ margin: '6px 0 0' }}>No photos yet. Add one only with the member's or family's consent.</p>}
          {p.photos.length > 0 && (
            <div className="photo-grid" style={{ marginTop: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))' }}>
              {p.photos.map((pid) => (
                <div className="photo-item" key={pid}><Photo p={p} photoId={pid} />
                  <button type="button" className="link-btn" style={{ color: 'var(--danger)' }} onClick={() => removePhoto(pid)}>Remove photo</button></div>
              ))}
            </div>
          )}
        </div>

        <form className="card stack" onSubmit={activate} style={{ background: 'var(--wash)' }}>
          <h3>Activate a plan by hand</h3>
          <span className="muted small">For cash, bank transfer or a complimentary upgrade. It is recorded under Payments.</span>
          <div className="form-grid form-grid-3">
            <Field label="Plan"><Select value={grant.plan_code} onChange={(v) => setGrant({ ...grant, plan_code: v, amount: (plans.find((x) => x.code === v) || {}).price ?? '' })}
              options={plans.map((x) => ({ value: x.code, label: x.code === 'free' ? 'Free (remove paid plan)' : `${x.name}, ${durationLabel(x.duration_days)}` }))} placeholder="Choose" required /></Field>
            <Field label="Amount received (₹)"><input type="number" min="0" value={grant.amount} onChange={(e) => setGrant({ ...grant, amount: e.target.value })} disabled={grant.plan_code === 'free'} /></Field>
            <Field label="Note"><input type="text" value={grant.note} maxLength={120} placeholder="Cash at office" onChange={(e) => setGrant({ ...grant, note: e.target.value })} /></Field>
          </div>
          <div><button type="submit" className="btn btn-primary btn-sm" disabled={!grant.plan_code}>Activate plan</button></div>
        </form>

        {d.payments.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Plan</th><th className="num">Amount</th><th>Status</th><th>How</th></tr></thead>
              <tbody>{d.payments.map((x) => <tr key={x.id}><td>{formatDate(x.created_at)}</td><td>{x.plan_name}</td><td className="num">{inr(x.amount)}</td><td>{x.status}</td><td>{GATEWAY[x.gateway] || x.gateway}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
      {confirmDelete && (
        <Confirm title={`Delete ${m.name}?`} yesLabel="Delete member" danger onYes={remove} onClose={() => setConfirmDelete(false)}>
          <p>This removes the profile, photos, interests and messages for good. Payment records are kept.</p>
        </Confirm>
      )}
    </Modal>
  );
}

/* ---------- members ---------- */

function Members() {
  const { toast } = useApp();
  const initial = new URLSearchParams(window.location.search);
  const [f, setF] = useState({ q: '', status: initial.get('status') || '', plan: initial.get('plan') || '', gender: '', sample: '', page: 1 });
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(() => { api(`/admin/members?${toQuery(f)}`).then(setData).catch((e) => toast(e.message, 'err')); }, [f, toast]);
  useEffect(() => { load(); }, [load]);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v, page: 1 }));

  const exportCsv = async () => {
    try {
      const blob = await api(`/admin/members/export?${toQuery({ ...f, page: '' })}`, { blob: true });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'members.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { toast(e.message, 'err'); }
  };

  return (
    <>
      <div className="row-between">
        <h1 className="page-title">Members</h1>
        <button type="button" className="btn btn-ghost btn-sm" onClick={exportCsv}><Icon name="download" size={15} /> Download as Excel (CSV)</button>
      </div>
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); set('q')(q); }}>
        <input type="search" value={q} placeholder="Search name, profile ID, mobile, email or city" onChange={(e) => setQ(e.target.value)} aria-label="Search members" />
        <button type="submit" className="btn btn-primary btn-sm">Search</button>
        <Select value={f.status} onChange={set('status')} placeholder="Any status" aria-label="Status" options={[{ value: 'active', label: 'Active' }, { value: 'pending', label: 'Pending' }, { value: 'rejected', label: 'Rejected' }, { value: 'blocked', label: 'Blocked' }]} />
        <Select value={f.plan} onChange={set('plan')} placeholder="Any plan" aria-label="Plan" options={[{ value: 'paid', label: 'Paid' }, { value: 'free', label: 'Free' }]} />
        <Select value={f.gender} onChange={set('gender')} placeholder="Brides and grooms" aria-label="Bride or groom" options={[{ value: 'female', label: 'Brides' }, { value: 'male', label: 'Grooms' }]} />
        <Select value={f.sample} onChange={set('sample')} placeholder="Real and sample" aria-label="Sample profiles" options={[{ value: 'no', label: 'Real members only' }, { value: 'yes', label: 'Sample profiles only' }]} />
      </form>
      {!data && <Loading />}
      {data && data.items.length === 0 && <Empty title="No members match"><span>Change the search or filters.</span></Empty>}
      {data && data.items.length > 0 && (
        <>
          <div className="muted small" style={{ marginBottom: 8 }}>{data.total} {data.total === 1 ? 'member' : 'members'}</div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Member</th><th>Bride / groom</th><th>Contact</th><th>City</th><th>Plan</th><th>Status</th><th>Registered</th><th /></tr></thead>
              <tbody>
                {data.items.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.name}</strong>{m.verified && <Icon name="shield" size={14} />}<div className="muted small">{m.profile_id}{m.is_sample ? ', sample' : ''}</div></td>
                    <td>{m.gender === 'female' ? 'Bride' : 'Groom'}, {m.age}</td>
                    <td>{m.mobile}<div className="muted small">{m.email}</div></td>
                    <td>{m.city}</td>
                    <td>{m.membership.plan_name}</td>
                    <td><StatusPill status={m.status} /></td>
                    <td>{formatDate(m.created_at)}</td>
                    <td><button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(m.id)}>Manage</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} onPage={(n) => setF((x) => ({ ...x, page: n }))} />
        </>
      )}
      {open && <MemberModal id={open} onClose={() => setOpen(null)} onChanged={load} />}
    </>
  );
}

/* ---------- approvals ---------- */

function Approvals() {
  const { toast, meta } = useApp();
  const [items, setItems] = useState(null);
  const [reasons, setReasons] = useState({});
  const [open, setOpen] = useState(null);
  const load = useCallback(() => { api('/admin/members?status=pending&page_size=50').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  useEffect(() => { load(); }, [load]);
  const decide = async (m, body, text) => {
    try { await api(`/admin/members/${m.id}`, { method: 'PATCH', body }); toast(text); load(); } catch (e) { toast(e.message, 'err'); }
  };
  return (
    <>
      <h1 className="page-title">Profile approvals</h1>
      <p className="muted">New and corrected profiles wait here. Approved profiles appear in search at once.</p>
      {!items && <Loading />}
      {items && items.length === 0 && <Empty title="Nothing waiting for approval"><span>New registrations will show up here.</span></Empty>}
      {items && items.map((m) => (
        <div className="card" key={m.id}>
          <div className="row-between">
            <div>
              <strong style={{ fontSize: 18 }}>{m.name}</strong> <span className="muted small">{m.profile_id}</span>
              <div className="muted">{m.gender === 'female' ? 'Bride' : 'Groom'}, {m.age} years, {[m.religion, m.caste].filter(Boolean).join(', ')}, {[m.city, m.state].filter(Boolean).join(', ')}</div>
              <div className="muted small">{m.mobile}, {m.email}. Registered {timeAgo(m.created_at)}. Profile {m.completion}% complete.</div>
            </div>
            <div className="row">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(m.id)}>See full profile</button>
              <button type="button" className="btn btn-good btn-sm" onClick={() => decide(m, { status: 'active' }, 'Profile approved')}><Icon name="check" size={15} /> Approve</button>
              <button type="button" className="btn btn-good btn-sm" onClick={() => decide(m, { status: 'active', verified: true }, 'Profile approved and verified')}><Icon name="shield" size={15} /> Approve and verify</button>
            </div>
          </div>
          <form className="row" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); decide(m, { status: 'rejected', reject_reason: reasons[m.id] || '' }, 'Profile rejected'); }}>
            <input type="text" placeholder="Reason for rejection, shown to the member" value={reasons[m.id] || ''} style={{ flex: 1, minWidth: 220 }}
              onChange={(e) => setReasons({ ...reasons, [m.id]: e.target.value })} aria-label={`Reason for rejecting ${m.name}`} />
            <button type="submit" className="btn btn-danger btn-sm">Reject</button>
          </form>
        </div>
      ))}
      {open && <MemberModal id={open} onClose={() => setOpen(null)} onChanged={load} />}
      {meta && !meta.settings.require_approval && <p className="muted small">Approval is switched off in Settings, so new profiles go live immediately.</p>}
    </>
  );
}

/* ---------- plans ---------- */

const NEW_PLAN = { name: '', price: '', duration_days: 90, contact_views: 30, can_message: true, featured_listing: false, recommended: false, active: true, features: '', sort: 10 };

function PlansAdmin() {
  const { toast, site } = useApp();
  const [plans, setPlans] = useState(null);
  const [edit, setEdit] = useState(null);
  const [removing, setRemoving] = useState(null);
  const load = useCallback(() => { api('/admin/plans').then((r) => setPlans(r.items)).catch(() => setPlans([])); }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    const body = { ...edit, features: typeof edit.features === 'string' ? edit.features : edit.features.join('\n') };
    try {
      if (edit.code) await api(`/admin/plans/${edit.code}`, { method: 'PUT', body });
      else await api('/admin/plans', { method: 'POST', body });
      toast('Plan saved'); setEdit(null); load();
    } catch (err) { toast(err.message, 'err'); }
  };
  const remove = async () => {
    try { await api(`/admin/plans/${removing.code}`, { method: 'DELETE' }); toast('Plan deleted'); load(); } catch (err) { toast(err.message, 'err'); }
    setRemoving(null);
  };
  const isFree = edit && edit.code === 'free';

  return (
    <>
      <div className="row-between">
        <h1 className="page-title">Membership plans</h1>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEdit({ ...NEW_PLAN })}><Icon name="plus" size={15} /> Add a plan</button>
      </div>
      <p className="muted">Prices and limits change on the site as soon as you save. The free plan opens {site.free_profile_views} profiles; change that number in <Link to="/admin/settings">Settings</Link>.</p>
      {!plans && <Loading />}
      {plans && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Plan</th><th className="num">Price</th><th>Duration</th><th className="num">Contact views</th><th>Chat</th><th>Shown first</th><th>On sale</th><th /></tr></thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.code}>
                  <td><strong>{p.name}</strong>{p.recommended && <span className="pill pill-warn" style={{ marginLeft: 8 }}>Recommended</span>}</td>
                  <td className="num">{p.code === 'free' ? 'Free' : inr(p.price)}</td>
                  <td>{p.code === 'free' ? 'Always' : durationLabel(p.duration_days)}</td>
                  <td className="num">{p.contact_views}</td>
                  <td>{p.can_message ? 'Yes' : 'No'}</td>
                  <td>{p.featured_listing ? 'Yes' : 'No'}</td>
                  <td><span className={`pill ${p.active ? 'pill-good' : ''}`}>{p.active ? 'Yes' : 'Off'}</span></td>
                  <td>
                    <div className="row" style={{ flexWrap: 'nowrap' }}>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit({ ...p, features: p.features.join('\n') })}>Edit</button>
                      {p.code !== 'free' && <button type="button" className="icon-btn" aria-label={`Delete ${p.name}`} onClick={() => setRemoving(p)}><Icon name="trash" size={16} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && (
        <Modal title={edit.code ? `Edit ${edit.name} plan` : 'Add a plan'} onClose={() => setEdit(null)} wide>
          <form className="stack" onSubmit={save}>
            <div className="form-grid">
              <Field label="Plan name"><input type="text" value={edit.name} maxLength={40} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required /></Field>
              <Field label="Order on the page" hint="Lower numbers show first."><input type="number" value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: e.target.value })} /></Field>
              {!isFree && (
                <>
                  <Field label="Price (₹)"><input type="number" min="1" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} required /></Field>
                  <Field label="Duration (days)" hint="90 = 3 months, 180 = 6 months, 365 = 12 months."><input type="number" min="1" value={edit.duration_days} onChange={(e) => setEdit({ ...edit, duration_days: e.target.value })} required /></Field>
                  <Field label="Contact views" hint="How many members' mobile and email this plan can open."><input type="number" min="0" value={edit.contact_views} onChange={(e) => setEdit({ ...edit, contact_views: e.target.value })} /></Field>
                </>
              )}
              <Field label="Features shown on the plan card" hint="One per line." wide>
                <textarea value={edit.features} onChange={(e) => setEdit({ ...edit, features: e.target.value })} />
              </Field>
            </div>
            {!isFree && (
              <div className="row">
                <Toggle checked={edit.can_message} onChange={(v) => setEdit({ ...edit, can_message: v })} label="Can chat" />
                <Toggle checked={edit.featured_listing} onChange={(v) => setEdit({ ...edit, featured_listing: v })} label="Profile shown first in search" />
                <Toggle checked={edit.recommended} onChange={(v) => setEdit({ ...edit, recommended: v })} label="Mark as recommended" />
                <Toggle checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="On sale" />
              </div>
            )}
            <div className="row-end">
              <button type="button" className="btn btn-ghost" onClick={() => setEdit(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save plan</button>
            </div>
          </form>
        </Modal>
      )}
      {removing && (
        <Confirm title={`Delete the ${removing.name} plan?`} yesLabel="Delete plan" danger onYes={remove} onClose={() => setRemoving(null)}>
          <p>Members cannot buy it any more. To pause a plan instead, edit it and switch off On sale.</p>
        </Confirm>
      )}
    </>
  );
}

/* ---------- payments ---------- */

function Payments() {
  const [f, setF] = useState({ status: 'paid', page: 1 });
  const [data, setData] = useState(null);
  useEffect(() => { api(`/admin/payments?${toQuery(f)}`).then(setData).catch(() => setData({ items: [], total: 0 })); }, [f]);
  return (
    <>
      <h1 className="page-title">Payments</h1>
      <div className="toolbar">
        <Select value={f.status} onChange={(v) => setF({ status: v, page: 1 })} placeholder="All payments" aria-label="Payment status"
          options={[{ value: 'paid', label: 'Paid' }, { value: 'created', label: 'Started, not completed' }, { value: 'failed', label: 'Failed' }]} />
        {data && <span className="muted">{data.total} {data.total === 1 ? 'payment' : 'payments'}</span>}
      </div>
      {!data && <Loading />}
      {data && data.items.length === 0 && <Empty title="No payments here yet"><span>Online and offline plan payments are listed here.</span></Empty>}
      {data && data.items.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Date</th><th>Member</th><th>Plan</th><th className="num">Amount</th><th>Status</th><th>How</th><th>Reference</th></tr></thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id}>
                  <td>{formatDate(p.paid_at || p.created_at)}</td>
                  <td><strong>{p.member_name}</strong> <span className="muted small">{p.profile_id}</span></td>
                  <td>{p.plan_name}</td><td className="num">{inr(p.amount)}</td>
                  <td><span className={`pill ${p.status === 'paid' ? 'pill-good' : p.status === 'failed' ? 'pill-bad' : ''}`}>{p.status}</span></td>
                  <td>{GATEWAY[p.gateway] || p.gateway}</td><td className="small">{p.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pager page={data.page} pages={data.pages} onPage={(n) => setF({ ...f, page: n })} />}
    </>
  );
}

/* ---------- reports ---------- */

function Reports() {
  const { toast } = useApp();
  const [status, setStatus] = useState('open');
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(() => { api(`/admin/reports?status=${status}`).then((r) => setItems(r.items)).catch(() => setItems([])); }, [status]);
  useEffect(() => { load(); }, [load]);
  const update = async (r, body, text) => {
    try { await api(`/admin/reports/${r.id}`, { method: 'PATCH', body }); toast(text); load(); } catch (e) { toast(e.message, 'err'); }
  };
  return (
    <>
      <h1 className="page-title">Reports</h1>
      <div className="tabs" role="tablist">
        {[['open', 'Open'], ['resolved', 'Resolved'], ['', 'All']].map(([k, label]) => (
          <button type="button" key={label} role="tab" aria-selected={status === k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{label}</button>
        ))}
      </div>
      {!items && <Loading />}
      {items && items.length === 0 && <Empty title="No reports here"><span>When a member reports a profile, it shows up here.</span></Empty>}
      {items && items.map((r) => (
        <div className="card" key={r.id}>
          <div className="row-between">
            <div>
              <strong>{r.reason}</strong> <span className={`pill ${r.status === 'open' ? 'pill-warn' : 'pill-good'}`}>{r.status}</span>
              <div>Against <button type="button" className="link-btn" onClick={() => r.reported.id && setOpen(r.reported.id)}>{r.reported.name} ({r.reported.profile_id})</button>
                {r.reported.status === 'blocked' && <span className="pill pill-bad" style={{ marginLeft: 8 }}>Blocked</span>}</div>
              <div className="muted small">Reported by {r.reporter.name} ({r.reporter.profile_id}), {timeAgo(r.created_at)}</div>
              {r.details && <p style={{ margin: '8px 0 0' }}>“{r.details}”</p>}
              {r.admin_note && <p className="muted small" style={{ margin: '6px 0 0' }}>Note: {r.admin_note}</p>}
            </div>
            {r.status === 'open' ? (
              <div className="row">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => update(r, { status: 'resolved', admin_note: 'Checked, no action needed' }, 'Report closed')}>Close, no action</button>
                {r.reported.id && r.reported.status !== 'blocked' && (
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => update(r, { status: 'resolved', block_member: true, admin_note: 'Member blocked' }, 'Member blocked and report closed')}><Icon name="ban" size={15} /> Block member</button>
                )}
              </div>
            ) : (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => update(r, { status: 'open' }, 'Report reopened')}>Reopen</button>
            )}
          </div>
        </div>
      ))}
      {open && <MemberModal id={open} onClose={() => setOpen(null)} onChanged={load} />}
    </>
  );
}

/* ---------- stories & enquiries ---------- */

const NEW_STORY = { bride_name: '', groom_name: '', city: '', wedding_date: '', story: '' };

function StoriesAdmin() {
  const { toast } = useApp();
  const [items, setItems] = useState(null);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState(NEW_STORY);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(() => { api('/admin/stories').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  useEffect(() => { load(); }, [load]);
  const act = async (fn, text) => { try { await fn(); toast(text); load(); } catch (e) { toast(e.message, 'err'); } };
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const add = async (e) => {
    e.preventDefault(); setError('');
    if (!f.bride_name.trim() || !f.groom_name.trim() || f.story.trim().length < 30) { setError('Add both names and a few lines of the story.'); return; }
    setBusy(true);
    try {
      const form = new FormData();
      Object.entries(f).forEach(([k, v]) => form.append(k, v));
      if (file) form.append('file', await shrink(file, 1600), 'story.jpg');
      await api('/admin/stories', { method: 'POST', form });
      toast('Story published');
      setF(NEW_STORY); setFile(null); setAdding(false); load();
    } catch (err) { setError(err.message); }
    setBusy(false);
  };
  return (
    <>
      <div className="row-between">
        <h1 className="page-title">Success stories</h1>
        {!adding && <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Add a story</button>}
      </div>
      <p className="muted">Stories you add here, and stories sent by members. Only published stories show on the site. The newest three appear on the home page.</p>
      {adding && (
        <form className="card stack" onSubmit={add}>
          <h2>Add a story</h2>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="form-grid">
            <Field label="Bride's name"><input type="text" value={f.bride_name} maxLength={60} onChange={set('bride_name')} /></Field>
            <Field label="Groom's name"><input type="text" value={f.groom_name} maxLength={60} onChange={set('groom_name')} /></Field>
            <Field label="City" hint="Optional"><input type="text" value={f.city} maxLength={40} onChange={set('city')} /></Field>
            <Field label="Wedding date" hint="Optional"><input type="date" value={f.wedding_date} onChange={set('wedding_date')} /></Field>
            <Field label="Their story" hint="How they found each other and how the families met." wide>
              <textarea value={f.story} maxLength={1500} onChange={set('story')} />
            </Field>
            <Field label="Couple's photo" hint="Optional. A wide photo works best. Use it only with the couple's permission." wide>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile((e.target.files && e.target.files[0]) || null)} />
            </Field>
          </div>
          <div className="row-end" style={{ marginTop: 0 }}>
            <button type="button" className="btn btn-ghost" onClick={() => { setAdding(false); setError(''); }}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish story'}</button>
          </div>
        </form>
      )}
      {!items && <Loading />}
      {items && items.length === 0 && <Empty title="No stories yet"><span>Add one above, or wait for members to share theirs from the Success stories page.</span></Empty>}
      {items && items.map((s) => (
        <div className="card" key={s.id}>
          <div className="story-admin">
            {s.photo && <img src={siteImageUrl(s.photo)} alt="" />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="row-between">
                <div><strong>{s.bride_name} and {s.groom_name}</strong> <span className={`pill ${s.status === 'published' ? 'pill-good' : 'pill-warn'}`}>{s.status === 'published' ? 'Published' : 'Waiting'}</span>
                  {s.is_sample && <> <span className="badge badge-sample">Sample</span></>}
                  <div className="muted small">{[s.city, s.wedding_date ? `married ${formatDate(s.wedding_date)}` : null, `added ${timeAgo(s.created_at)}`].filter(Boolean).join(', ')}</div></div>
                <div className="row">
                  {s.status === 'published'
                    ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(() => api(`/admin/stories/${s.id}`, { method: 'PATCH', body: { status: 'pending' } }), 'Story unpublished')}>Unpublish</button>
                    : <button type="button" className="btn btn-good btn-sm" onClick={() => act(() => api(`/admin/stories/${s.id}`, { method: 'PATCH', body: { status: 'published' } }), 'Story published')}>Publish</button>}
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => act(() => api(`/admin/stories/${s.id}`, { method: 'DELETE' }), 'Story deleted')}>Delete</button>
                </div>
              </div>
              <p style={{ margin: '10px 0 0' }}>{s.story}</p>
            </div>
          </div>
        </div>
      ))}
    </>
  );
}

function TestimonialsAdmin() {
  const { toast } = useApp();
  const [items, setItems] = useState(null);
  const [f, setF] = useState({ name: '', place: '', text: '' });
  const [error, setError] = useState('');
  const load = useCallback(() => { api('/admin/testimonials').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  useEffect(() => { load(); }, [load]);
  const add = async (e) => {
    e.preventDefault(); setError('');
    try {
      await api('/admin/testimonials', { method: 'POST', body: f });
      toast('Testimonial added to the home page');
      setF({ name: '', place: '', text: '' }); load();
    } catch (err) { setError(err.message); }
  };
  const remove = async (id) => {
    try { await api(`/admin/testimonials/${id}`, { method: 'DELETE' }); toast('Testimonial deleted'); load(); } catch (err) { toast(err.message, 'err'); }
  };
  return (
    <>
      <h1 className="page-title">Testimonials</h1>
      <p className="muted">What members and their families said about the service. These rotate in the "What families say" section of the home page. Add only words a real person gave you, with their permission.</p>
      <form className="card stack" onSubmit={add}>
        <h2>Add a testimonial</h2>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="form-grid">
          <Field label="Name" hint="For example: Sunita Devi, or Mother of a bride."><input type="text" value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="City" hint="Optional"><input type="text" value={f.place} maxLength={60} onChange={(e) => setF({ ...f, place: e.target.value })} /></Field>
          <Field label="What they said" wide><textarea value={f.text} maxLength={600} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
        </div>
        <div><button type="submit" className="btn btn-primary">Add testimonial</button></div>
      </form>
      {!items && <Loading />}
      {items && items.length === 0 && <Empty title="No testimonials yet"><span>The section stays hidden on the home page until you add one.</span></Empty>}
      {items && items.map((t) => (
        <div className="card" key={t.id}>
          <div className="row-between">
            <div><strong>{t.name}</strong>{t.place && <span className="muted">, {t.place}</span>} {t.is_sample && <span className="badge badge-sample">Sample</span>}
              <div className="muted small">added {timeAgo(t.created_at)}</div></div>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(t.id)}>Delete</button>
          </div>
          <p style={{ margin: '10px 0 0' }}>{t.text}</p>
        </div>
      ))}
    </>
  );
}

function Enquiries() {
  const { toast } = useApp();
  const [items, setItems] = useState(null);
  const load = useCallback(() => { api('/admin/enquiries').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  useEffect(() => { load(); }, [load]);
  const setStatus = async (e, status) => {
    try { await api(`/admin/enquiries/${e.id}`, { method: 'PATCH', body: { status } }); toast(status === 'closed' ? 'Enquiry closed' : 'Enquiry reopened'); load(); } catch (err) { toast(err.message, 'err'); }
  };
  return (
    <>
      <h1 className="page-title">Enquiries</h1>
      <p className="muted">Messages from the Contact us form.</p>
      {!items && <Loading />}
      {items && items.length === 0 && <Empty title="No enquiries yet" />}
      {items && items.map((e) => (
        <div className="card" key={e.id}>
          <div className="row-between">
            <div><strong>{e.name}</strong> <span className={`pill ${e.status === 'open' ? 'pill-warn' : ''}`}>{e.status}</span>
              <div className="muted small">{[e.mobile, e.email].filter(Boolean).join(', ')}, {timeAgo(e.created_at)}</div></div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(e, e.status === 'open' ? 'closed' : 'open')}>{e.status === 'open' ? 'Mark as answered' : 'Reopen'}</button>
          </div>
          <p style={{ margin: '10px 0 0' }}>{e.message}</p>
        </div>
      ))}
    </>
  );
}

/* ---------- settings ---------- */

function HomePhotos() {
  const { toast } = useApp();
  const [imgs, setImgs] = useState(null);
  const [busy, setBusy] = useState('');
  const heroInput = useRef(null);
  const journeyInput = useRef(null);
  const instaInput = useRef(null);
  useEffect(() => { api('/admin/site-images').then(setImgs).catch(() => setImgs({ hero: [], journey: null, insta: [] })); }, []);
  const upload = (slot) => async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy(slot);
    try {
      const form = new FormData();
      form.append('slot', slot);
      form.append('file', await shrink(file, slot === 'insta' ? 1200 : 2000), 'photo.jpg');
      setImgs(await api('/admin/site-images', { method: 'POST', form }));
      toast('Photo added to the home page');
    } catch (err) { toast(err.message, 'err'); }
    setBusy('');
  };
  const remove = async (imageId) => {
    try { setImgs(await api(`/admin/site-images/${imageId}`, { method: 'DELETE' })); toast('Photo removed'); } catch (err) { toast(err.message, 'err'); }
  };
  if (!imgs) return <div className="card"><Loading /></div>;
  return (
    <div className="card stack">
      <h2>Home page photos</h2>
      <p className="muted" style={{ margin: 0 }}>Real photos replace the illustrations on the home page. Use only photos you have the right to use: the client's own, or licensed stock photos.</p>
      <div>
        <div className="row-between">
          <strong>Top banner slideshow ({imgs.hero.length} of 6)</strong>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy === 'hero' || imgs.hero.length >= 6} onClick={() => heroInput.current.click()}>
            <Icon name="camera" size={15} /> {busy === 'hero' ? 'Uploading…' : 'Add banner photo'}
          </button>
          <input ref={heroInput} type="file" accept="image/jpeg,image/png,image/webp" className="hide" onChange={upload('hero')} aria-label="Choose a banner photo" />
        </div>
        <span className="field-hint">Wide photos work best, at least 1600 px across. With two or more, they change every 6 seconds.</span>
        {imgs.hero.length > 0 && (
          <div className="site-photos">
            {imgs.hero.map((imageId) => (
              <div key={imageId} className="site-photo">
                <img src={siteImageUrl(imageId)} alt="Banner" />
                <button type="button" className="link-btn" style={{ color: 'var(--danger)' }} onClick={() => remove(imageId)}>Remove</button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div>
        <div className="row-between">
          <strong>Photo beside "How it works"</strong>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy === 'journey'} onClick={() => journeyInput.current.click()}>
            <Icon name="camera" size={15} /> {busy === 'journey' ? 'Uploading…' : imgs.journey ? 'Replace photo' : 'Add photo'}
          </button>
          <input ref={journeyInput} type="file" accept="image/jpeg,image/png,image/webp" className="hide" onChange={upload('journey')} aria-label="Choose the How it works photo" />
        </div>
        <span className="field-hint">A tall (portrait) photo works best. It is shown in an arch frame.</span>
        {imgs.journey && (
          <div className="site-photos">
            <div className="site-photo site-photo-tall">
              <img src={siteImageUrl(imgs.journey)} alt="How it works" />
              <button type="button" className="link-btn" style={{ color: 'var(--danger)' }} onClick={() => remove(imgs.journey)}>Remove</button>
            </div>
          </div>
        )}
      </div>
      <div>
        <div className="row-between">
          <strong>Instagram photos ({(imgs.insta || []).length} of 9)</strong>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy === 'insta' || (imgs.insta || []).length >= 9} onClick={() => instaInput.current.click()}>
            <Icon name="camera" size={15} /> {busy === 'insta' ? 'Uploading…' : 'Add Instagram photo'}
          </button>
          <input ref={instaInput} type="file" accept="image/jpeg,image/png,image/webp" className="hide" onChange={upload('insta')} aria-label="Choose an Instagram photo" />
        </div>
        <span className="field-hint">Square photos work best, and 3, 6 or 9 photos fill the rows evenly. They show in the Instagram section at the bottom of the home page and link to the Instagram page set under Site details. Remove all of them to hide the section.</span>
        {(imgs.insta || []).length > 0 && (
          <div className="site-photos">
            {imgs.insta.map((imageId) => (
              <div key={imageId} className="site-photo site-photo-square">
                <img src={siteImageUrl(imageId)} alt="Instagram" />
                <button type="button" className="link-btn" style={{ color: 'var(--danger)' }} onClick={() => remove(imageId)}>Remove</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SettingsAdmin() {
  const { toast, loadMeta, meta } = useApp();
  const [s, setS] = useState(null);
  const [samples, setSamples] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [extra, setExtra] = useState({ stories: 0, testimonials: 0 });
  const loadSamples = useCallback(() => {
    api('/admin/stats').then((r) => { setSamples(r.sample_profiles); setExtra({ stories: r.sample_stories || 0, testimonials: r.sample_testimonials || 0 }); }).catch(() => {});
  }, []);
  useEffect(() => { api('/admin/settings').then(setS).catch(() => {}); loadSamples(); }, [loadSamples]);
  if (!s) return <Loading />;
  const set = (k) => (v) => setS((x) => ({ ...x, [k]: v }));
  const save = async (e) => {
    e.preventDefault();
    try { setS(await api('/admin/settings', { method: 'PUT', body: s })); await loadMeta(); toast('Settings saved'); } catch (err) { toast(err.message, 'err'); }
  };
  const addSamples = async () => {
    try { const r = await api('/admin/sample-profiles', { method: 'POST', body: { count: 24 } }); toast(`${r.created} sample profiles added`); loadSamples(); } catch (err) { toast(err.message, 'err'); }
  };
  const removeSamples = async () => {
    try {
      const r = await api('/admin/sample-profiles', { method: 'DELETE' });
      toast(`Deleted ${r.deleted} sample profiles, ${r.stories || 0} sample stories and ${r.testimonials || 0} sample testimonials`);
      loadSamples();
    } catch (err) { toast(err.message, 'err'); }
    setConfirm(false);
  };
  return (
    <>
      <h1 className="page-title">Settings</h1>
      <form className="stack" onSubmit={save}>
        <div className="card stack">
          <h2>Free plan and launch offer</h2>
          <div className="form-grid">
            <Field label="Free profile views" hint="How many full profiles a free member can open. After this they are asked to upgrade.">
              <input type="number" min="0" max="1000" value={s.free_profile_views} onChange={(e) => set('free_profile_views')(e.target.value)} />
            </Field>
            <Field label="Free interests per day" hint="0 means no limit.">
              <input type="number" min="0" max="1000" value={s.free_daily_interests} onChange={(e) => set('free_daily_interests')(e.target.value)} />
            </Field>
          </div>
          <Toggle checked={s.launch_free_mode} onChange={set('launch_free_mode')} label="Launch offer: keep everything free for all members" />
          <span className="muted small">While this is on, nobody hits the free limits and chat is open after an interest is accepted. Switch it off to start charging; plans and prices stay as they are.</span>
        </div>
        <div className="card stack">
          <h2>Approvals</h2>
          <Toggle checked={s.require_approval} onChange={set('require_approval')} label="Check every new profile before it appears in search" />
        </div>
        <div className="card stack">
          <h2>Site details</h2>
          <div className="form-grid">
            <Field label="Site name"><input type="text" value={s.site_name} maxLength={60} onChange={(e) => set('site_name')(e.target.value)} /></Field>
            <Field label="Tagline"><input type="text" value={s.tagline} maxLength={120} onChange={(e) => set('tagline')(e.target.value)} /></Field>
            <Field label="Support phone" hint="Shown in the footer and on the contact page."><input type="text" value={s.support_phone} maxLength={30} onChange={(e) => set('support_phone')(e.target.value)} /></Field>
            <Field label="Support email"><input type="email" value={s.support_email} maxLength={120} onChange={(e) => set('support_email')(e.target.value)} /></Field>
            <Field label="Instagram page link" hint="For example https://www.instagram.com/yourpage. Adds the Follow button and links the Instagram photos on the home page." wide>
              <input type="url" value={s.instagram_url || ''} maxLength={200} placeholder="https://www.instagram.com/" onChange={(e) => set('instagram_url')(e.target.value)} />
            </Field>
          </div>
        </div>
        <div className="row-end" style={{ marginTop: 0 }}><button type="submit" className="btn btn-primary">Save settings</button></div>
      </form>

      <HomePhotos />

      <div className="card stack">
        <h2>Payment gateway</h2>
        {meta?.payments?.razorpay
          ? <div className="form-good">Razorpay is connected. Members can pay online.</div>
          : <div className="form-note">Razorpay is not connected yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the server settings (.env) to accept online payments.{meta?.payments?.test_mode ? ' Until then, choosing a plan activates it as a test payment without charge.' : ' Until then, activate plans by hand from the Members page.'}</div>}
      </div>

      <div className="card stack">
        <h2>Sample content</h2>
        <p className="muted" style={{ margin: 0 }}>Invented profiles, success stories and testimonials, tagged Sample on the site, so pages are not empty while you set things up. Right now there are <strong>{samples ?? '…'}</strong> sample profiles, <strong>{extra.stories}</strong> sample stories and <strong>{extra.testimonials}</strong> sample testimonials. Delete them before the public launch.</p>
        <div className="row">
          <button type="button" className="btn btn-ghost btn-sm" onClick={addSamples}>Add 24 sample profiles</button>
          <button type="button" className="btn btn-danger btn-sm" disabled={!samples && !extra.stories && !extra.testimonials} onClick={() => setConfirm(true)}>Delete all sample content</button>
        </div>
      </div>
      {confirm && (
        <Confirm title="Delete all sample content?" yesLabel="Delete sample content" danger onYes={removeSamples} onClose={() => setConfirm(false)}>
          <p>{samples} sample profiles (and anything sent to or from them), {extra.stories} sample stories and {extra.testimonials} sample testimonials will be removed. Real members, stories and testimonials are not touched.</p>
        </Confirm>
      )}
    </>
  );
}

/* ---------- shell ---------- */

export default function Admin() {
  const { logout } = useApp();
  const navigate = useNavigate();
  const [s, setS] = useState(null);
  useEffect(() => { api('/admin/stats').then(setS).catch(() => {}); }, []);
  const link = (to, icon, label, count, end) => (
    <NavLink to={to} end={end}><Icon name={icon} size={17} /> {label}{count > 0 && <span className="count">{count}</span>}</NavLink>
  );
  return (
    <div className="wrap shell">
      <nav className="side" aria-label="Admin">
        <div className="side-head">Admin panel</div>
        {link('/admin', 'home', 'Dashboard', 0, true)}
        {link('/admin/members', 'users', 'Members')}
        {link('/admin/approvals', 'shield', 'Approvals', s?.pending_approvals)}
        {link('/admin/plans', 'crown', 'Plans')}
        {link('/admin/payments', 'rupee', 'Payments')}
        {link('/admin/reports', 'flag', 'Reports', s?.open_reports)}
        {link('/admin/stories', 'book', 'Stories', s?.pending_stories)}
        {link('/admin/testimonials', 'chat', 'Testimonials')}
        {link('/admin/enquiries', 'mail', 'Enquiries', s?.open_enquiries)}
        {link('/admin/settings', 'filter', 'Settings')}
        {IS_APP && <button type="button" className="side-logout" onClick={() => { logout(); navigate('/'); }}><Icon name="logout" size={17} /> Log out</button>}
      </nav>
      <div className="stack">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="members" element={<Members />} />
          <Route path="approvals" element={<Approvals />} />
          <Route path="plans" element={<PlansAdmin />} />
          <Route path="payments" element={<Payments />} />
          <Route path="reports" element={<Reports />} />
          <Route path="stories" element={<StoriesAdmin />} />
          <Route path="testimonials" element={<TestimonialsAdmin />} />
          <Route path="enquiries" element={<Enquiries />} />
          <Route path="settings" element={<SettingsAdmin />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </div>
    </div>
  );
}
