// Member panel: overview, matches, interests, shortlist, visitors, chat, profile editing, photos, membership, settings.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app';
import { IS_APP } from '../platform';
import {
  Badges, CheckList, Chip, Confirm, Empty, Field, Icon, Loading, MatchPill, Pager, Photo, ProfileRow, ProfileTile, Select, Toggle, VTick, facts,
} from '../components';
import { daysLeft, formatDate, formatTime, heightOptions, inr, timeAgo } from '../format';
import { shrink } from '../image';

/* ---------- overview ---------- */

function PlanSummary() {
  const { user, site } = useApp();
  const m = user.membership;
  const v = user.views;
  return (
    <div className="card">
      <div className="card-head">
        <h2>Membership</h2>
        <span className={`pill ${m.paid ? 'pill-warn' : ''}`}>{m.paid && <Icon name="crown" size={13} />} {m.plan_name} plan</span>
      </div>
      {m.paid ? (
        <p>Active till <strong>{formatDate(m.expires_at)}</strong> ({daysLeft(m.expires_at)} days left). Contact views left: <strong>{m.contact_views_left}</strong>.</p>
      ) : site.launch_free_mode ? (
        <p>Launch offer is on. You can open unlimited profiles and chat with accepted matches for free.</p>
      ) : (
        <>
          <p style={{ marginBottom: 6 }}><strong>{Math.min(v.used, v.limit)} of {v.limit}</strong> free profile views used</p>
          <div className="meter" role="img" aria-label={`${Math.min(v.used, v.limit)} of ${v.limit} free profile views used`}>
            <span style={{ width: `${Math.min(100, (v.used / Math.max(1, v.limit)) * 100)}%` }} />
          </div>
          {m.expired_plan && <p className="muted small" style={{ marginTop: 8 }}>Your {m.expired_plan} plan has ended.</p>}
        </>
      )}
      <div className="row" style={{ marginTop: 14 }}>
        <Link to="/plans" className="btn btn-primary btn-sm">{m.paid ? 'See plans' : 'Upgrade membership'}</Link>
        <Link to="/my/membership" className="btn btn-ghost btn-sm">Membership details</Link>
      </div>
    </div>
  );
}

function InterestRow({ item, onChange, compact }) {
  const { toast, handleLimit } = useApp();
  const [busy, setBusy] = useState(false);
  const p = item.profile;
  const run = async (fn, text) => {
    setBusy(true);
    try { await fn(); toast(text); onChange(); } catch (e) { if (!handleLimit(e)) toast(e.message, 'err'); }
    setBusy(false);
  };
  return (
    <div className="list-row">
      <Link to={`/profile/${p.id}`}><Photo p={p} size="sm" /></Link>
      <div className="grow">
        <Link to={`/profile/${p.id}`} className="name">{p.name}</Link> <Badges p={p} />
        <div className="muted small">{facts(p).slice(0, compact ? 2 : 4).join(', ')}</div>
        {item.message && !compact && <div className="small">“{item.message}”</div>}
        <div className="muted small">{item.direction === 'sent' ? 'Sent' : 'Received'} {timeAgo(item.created_at)}</div>
      </div>
      <div className="row">
        {item.direction === 'received' && item.status === 'pending' && (
          <>
            <button type="button" className="btn btn-good btn-sm" disabled={busy}
              onClick={() => run(() => api(`/interests/${item.id}/respond`, { method: 'POST', body: { action: 'accept' } }), 'Interest accepted')}>Accept</button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy}
              onClick={() => run(() => api(`/interests/${item.id}/respond`, { method: 'POST', body: { action: 'decline' } }), 'Interest declined')}>Decline</button>
          </>
        )}
        {item.direction === 'sent' && item.status === 'pending' && (
          <>
            <span className="pill pill-warn">Waiting for reply</span>
            <button type="button" className="link-btn" disabled={busy}
              onClick={() => run(() => api(`/interests/${item.id}`, { method: 'DELETE' }), 'Interest withdrawn')}>Withdraw</button>
          </>
        )}
        {item.status === 'accepted' && (
          <>
            <span className="pill pill-good">Accepted</span>
            <Link to={`/my/messages?with=${p.id}`} className="btn btn-ghost btn-sm"><Icon name="chat" size={15} /> Chat</Link>
          </>
        )}
        {item.status === 'declined' && <span className="pill">{item.direction === 'sent' ? 'Not accepted' : 'Declined'}</span>}
      </div>
    </div>
  );
}

function Overview() {
  const { user, refresh } = useApp();
  const [matches, setMatches] = useState(null);
  const [received, setReceived] = useState(null);
  const c = user.counts;

  const load = useCallback(() => {
    api('/matches?page_size=4').then(setMatches).catch(() => setMatches({ items: [] }));
    api('/interests?box=received').then((r) => setReceived(r.items.filter((i) => i.status === 'pending'))).catch(() => setReceived([]));
    refresh();
  }, [refresh]);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <div>
        <h1 className="page-title">Namaste, {(user.name || '').split(' ')[0]}</h1>
        <div className="muted">Profile ID {user.profile_id} <Badges p={user} /></div>
      </div>

      <div className="stats">
        <Link to="/my/interests" className={`stat${c.interests_pending ? ' stat-alert' : ''}`}><span className="stat-num">{c.interests_pending}</span><span className="stat-label">Interests to answer</span></Link>
        <Link to="/my/messages" className={`stat${c.unread_messages ? ' stat-alert' : ''}`}><span className="stat-num">{c.unread_messages}</span><span className="stat-label">Unread messages</span></Link>
        <Link to="/my/visitors" className="stat"><span className="stat-num">{c.visitors}</span><span className="stat-label">Viewed your profile</span></Link>
        <Link to="/my/shortlist" className="stat"><span className="stat-num">{c.shortlist}</span><span className="stat-label">Shortlisted by you</span></Link>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-head"><h2>Profile strength</h2><strong>{user.completion}%</strong></div>
          <div className="meter meter-good" role="img" aria-label={`Profile ${user.completion}% complete`}><span style={{ width: `${user.completion}%` }} /></div>
          <p className="muted" style={{ marginTop: 10 }}>
            {user.completion >= 90 ? 'Your profile is complete. Complete profiles get more interests.' : 'Profiles with a photo, family details and partner preferences get more interests.'}
          </p>
          <div className="row">
            <Link to="/my/profile" className="btn btn-ghost btn-sm"><Icon name="edit" size={15} /> Edit profile</Link>
            {!user.photo && <Link to="/my/photos" className="btn btn-primary btn-sm"><Icon name="camera" size={15} /> Add a photo</Link>}
            <Link to={`/profile/${user.id}`} className="btn btn-ghost btn-sm"><Icon name="eye" size={15} /> View my profile</Link>
          </div>
        </div>
        <PlanSummary />
      </div>

      {received && received.length > 0 && (
        <div className="card">
          <div className="card-head"><h2>Interests waiting for your reply</h2><Link to="/my/interests">See all</Link></div>
          {received.slice(0, 3).map((i) => <InterestRow key={i.id} item={i} onChange={load} compact />)}
        </div>
      )}

      <div>
        <div className="row-between" style={{ marginBottom: 14 }}>
          <h2 className="section-title" style={{ fontSize: 24 }}>Matches for you</h2>
          <Link to="/my/matches" className="btn btn-ghost btn-sm">See all matches</Link>
        </div>
        {!matches && <Loading />}
        {matches && matches.items.length === 0 && (
          <Empty title="No matches yet"><span>Widen your partner preferences or try a search.</span><Link to="/search" className="btn btn-ghost btn-sm">Search profiles</Link></Empty>
        )}
        {matches && matches.items.length > 0 && <div className="tiles">{matches.items.map((p) => <ProfileTile key={p.id} p={p} />)}</div>}
      </div>
    </>
  );
}

/* ---------- matches ---------- */

function Matches() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  useEffect(() => { setData(null); api(`/matches?page=${page}&page_size=12`).then(setData).catch(() => setData({ items: [], pages: 1 })); }, [page]);
  return (
    <>
      <h1 className="page-title">My matches</h1>
      {data && !data.has_preferences && (
        <div className="banner">
          <span>Set your partner preferences to see the best matches first.</span>
          <Link to="/my/profile?tab=partner" className="btn btn-ghost btn-sm">Set partner preferences</Link>
        </div>
      )}
      {!data && <Loading />}
      {data && data.items.length === 0 && (
        <Empty title="No matches for these preferences"><span>Widen the age range, or allow more communities or states.</span>
          <Link to="/my/profile?tab=partner" className="btn btn-ghost btn-sm">Change preferences</Link></Empty>
      )}
      {data && data.items.length > 0 && <div className="tiles">{data.items.map((p) => <ProfileTile key={p.id} p={p} />)}</div>}
      {data && <Pager page={data.page} pages={data.pages} onPage={(n) => { setPage(n); window.scrollTo({ top: 0 }); }} />}
    </>
  );
}

/* ---------- interests ---------- */

function Interests() {
  const { refresh } = useApp();
  const [box, setBox] = useState('received');
  const [items, setItems] = useState(null);
  const load = useCallback(() => {
    api(`/interests?box=${box}`).then((r) => setItems(r.items)).catch(() => setItems([]));
    refresh();
  }, [box, refresh]);
  useEffect(() => { setItems(null); load(); }, [load]);
  const empty = {
    received: ['No interests received yet', 'Add a photo and complete your profile to get noticed.'],
    sent: ['You have not sent any interests', 'Open a profile you like and send an interest.'],
    accepted: ['No accepted interests yet', 'When an interest is accepted, you can chat here.'],
  }[box];
  return (
    <>
      <h1 className="page-title">Interests</h1>
      <div className="tabs" role="tablist">
        {[['received', 'Received'], ['sent', 'Sent'], ['accepted', 'Accepted']].map(([k, label]) => (
          <button type="button" key={k} role="tab" aria-selected={box === k} className={box === k ? 'on' : ''} onClick={() => setBox(k)}>{label}</button>
        ))}
      </div>
      {!items && <Loading />}
      {items && items.length === 0 && <Empty title={empty[0]}><span>{empty[1]}</span><Link to="/search" className="btn btn-ghost btn-sm">Search profiles</Link></Empty>}
      {items && items.length > 0 && <div className="card">{items.map((i) => <InterestRow key={i.id} item={i} onChange={load} />)}</div>}
    </>
  );
}

/* ---------- shortlist & visitors ---------- */

function Shortlist() {
  const { toast, refresh } = useApp();
  const [items, setItems] = useState(null);
  const load = useCallback(() => { api('/me/shortlist').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  useEffect(() => { load(); }, [load]);
  const remove = async (p) => {
    try { await api(`/shortlist/${p.id}`, { method: 'DELETE' }); toast('Removed from shortlist'); load(); refresh(); } catch (e) { toast(e.message, 'err'); }
  };
  return (
    <>
      <h1 className="page-title">Shortlist</h1>
      {!items && <Loading />}
      {items && items.length === 0 && <Empty title="Your shortlist is empty"><span>Tap Shortlist on any profile to keep it here.</span><Link to="/search" className="btn btn-ghost btn-sm">Search profiles</Link></Empty>}
      {items && items.length > 0 && (
        <div className="results">
          {items.map((p) => (
            <ProfileRow key={p.id} p={p}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(p)}>Remove</button>
              <Link to={`/profile/${p.id}`} className="btn btn-primary btn-sm">View profile</Link>
            </ProfileRow>
          ))}
        </div>
      )}
    </>
  );
}

function Visitors() {
  const [tab, setTab] = useState('visitors');
  const [items, setItems] = useState(null);
  useEffect(() => { setItems(null); api(`/me/${tab}`).then((r) => setItems(r.items)).catch(() => setItems([])); }, [tab]);
  return (
    <>
      <h1 className="page-title">Profile views</h1>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'visitors'} className={tab === 'visitors' ? 'on' : ''} onClick={() => setTab('visitors')}>Who viewed my profile</button>
        <button type="button" role="tab" aria-selected={tab === 'viewed'} className={tab === 'viewed' ? 'on' : ''} onClick={() => setTab('viewed')}>Profiles I opened</button>
      </div>
      {!items && <Loading />}
      {items && items.length === 0 && <Empty title={tab === 'visitors' ? 'Nobody has viewed your profile yet' : 'You have not opened any profile yet'} />}
      {items && items.length > 0 && (
        <div className="card">
          {items.map((i) => (
            <div className="list-row" key={i.profile.id}>
              <Link to={`/profile/${i.profile.id}`}><Photo p={i.profile} size="sm" /></Link>
              <div className="grow">
                <Link to={`/profile/${i.profile.id}`} className="name">{i.profile.name}</Link> <Badges p={i.profile} />
                <div className="muted small">{facts(i.profile).slice(0, 4).join(', ')}</div>
              </div>
              <span className="muted small">{timeAgo(i.viewed_at)}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------- messages ---------- */

// Ready-made openers. Tapping one puts it in the message box; nothing is sent until the member presses Send.
const ICEBREAKERS = ['What does your ideal Sunday look like?', 'What do you like most about your city?', 'Shall our families talk this weekend?'];

// Interests and conversations: chats, interests waiting for a reply and the shortlist on the left, the open chat on the right.
function Messages() {
  const { toast, handleLimit, refresh } = useApp();
  const [params, setParams] = useSearchParams();
  const withId = params.get('with');
  const [pane, setPane] = useState('chats');
  const [list, setList] = useState(null);
  const [received, setReceived] = useState(null);
  const [saved, setSaved] = useState(null);
  const [thread, setThread] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  const loadList = useCallback(() => { api('/conversations').then(setList).catch(() => setList({ items: [] })); }, []);
  const loadSide = useCallback(() => {
    api('/interests?box=received').then((r) => setReceived(r.items.filter((i) => i.status === 'pending'))).catch(() => setReceived([]));
    api('/me/shortlist').then((r) => setSaved(r.items)).catch(() => setSaved([]));
  }, []);
  const loadThread = useCallback(async () => {
    if (!withId) { setThread(null); return; }
    try { setThread(await api(`/messages/${withId}`)); setError(''); } catch (e) { setThread(null); setError(e.message); }
  }, [withId]);

  useEffect(() => { loadList(); loadSide(); const t = setInterval(loadList, 20000); return () => clearInterval(t); }, [loadList, loadSide]);
  useEffect(() => {
    loadThread().then(() => { refresh(); loadList(); });
    if (!withId) return undefined;
    const t = setInterval(loadThread, 6000);
    return () => clearInterval(t);
  }, [loadThread, withId, refresh, loadList]);
  // open the newest chat by itself on wide screens, so the right side is never empty
  useEffect(() => {
    if (!withId && list && list.items.length && window.matchMedia('(min-width: 961px)').matches) setParams({ with: list.items[0].profile.id }, { replace: true });
  }, [withId, list, setParams]);
  const count = thread?.items.length || 0;
  useEffect(() => { if (endRef.current) endRef.current.scrollTop = endRef.current.scrollHeight; }, [count, withId]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      await api(`/messages/${withId}`, { method: 'POST', body: { text } });
      setText('');
      await loadThread();
      loadList();
    } catch (err) { if (!handleLimit(err)) toast(err.message, 'err'); }
  };
  const respond = async (item, action) => {
    setBusy(true);
    try {
      await api(`/interests/${item.id}/respond`, { method: 'POST', body: { action } });
      toast(action === 'accept' ? 'Interest accepted. You can chat now.' : 'Interest declined');
      loadSide(); loadList(); refresh();
      if (action === 'accept') { setPane('chats'); setParams({ with: item.profile.id }); }
    } catch (err) { if (!handleLimit(err)) toast(err.message, 'err'); }
    setBusy(false);
  };
  const line = (q) => [q.profession, q.city].filter(Boolean).join(' • ');
  const other = thread?.profile;

  return (
    <>
      <h1 className="page-title">Interests &amp; conversations</h1>
      <p className="section-sub" style={{ marginTop: 8, marginBottom: 0 }}>Chat directly with mutual matches and manage incoming interests.</p>
      <div className={`inbox chat${withId ? ' has-chat' : ''}`}>
        <div className="inbox-list">
          <div className="inbox-tabs" role="tablist">
            {[['chats', `Chats (${list ? list.items.length : 0})`], ['received', `Received (${received ? received.length : 0})`], ['saved', 'Shortlisted']].map(([k, label]) => (
              <button type="button" key={k} role="tab" aria-selected={pane === k} className={pane === k ? 'on' : ''} onClick={() => setPane(k)}>{label}</button>
            ))}
          </div>
          <div className="inbox-items chat-list">
            {pane === 'chats' && !list && <Loading />}
            {pane === 'chats' && list && list.items.length === 0 && (
              <div className="inbox-empty"><span>No conversations yet. You can chat with a member once an interest between you is accepted.</span></div>
            )}
            {pane === 'chats' && list && list.items.map((c) => (
              <button type="button" key={c.profile.id} className={`conv${c.profile.id === withId ? ' on' : ''}`} onClick={() => setParams({ with: c.profile.id })}>
                <Photo p={c.profile} size="xs" />
                <span className="conv-main">
                  <span className="conv-top">
                    <span className="conv-name">{c.profile.name}{c.profile.age ? `, ${c.profile.age}` : ''}</span>
                    <span className="conv-time">{c.last ? timeAgo(c.last.created_at) : ''}</span>
                  </span>
                  <span className="conv-last last">{c.last ? `${c.last.mine ? 'You: ' : ''}${c.last.text}` : 'Say namaste'}</span>
                  <span className="row" style={{ gap: 8 }}>
                    <MatchPill value={c.profile.match_percent} />
                    {c.unread > 0 && <span className="pill pill-brand">{c.unread} new</span>}
                  </span>
                </span>
              </button>
            ))}

            {pane === 'received' && !received && <Loading />}
            {pane === 'received' && received && received.length === 0 && (
              <div className="inbox-empty"><span>No interests are waiting for your reply.</span></div>
            )}
            {pane === 'received' && received && received.map((i) => (
              <div className="conv" key={i.id} style={{ cursor: 'default' }}>
                <Link to={`/profile/${i.profile.id}`}><Photo p={i.profile} size="xs" /></Link>
                <span className="conv-main">
                  <span className="conv-top">
                    <Link to={`/profile/${i.profile.id}`} className="conv-name" style={{ color: 'inherit' }}>{i.profile.name}{i.profile.age ? `, ${i.profile.age}` : ''}</Link>
                    <span className="conv-time">{timeAgo(i.created_at)}</span>
                  </span>
                  <span className="conv-last">{i.message ? `"${i.message}"` : line(i.profile)}</span>
                  <span className="conv-actions">
                    <button type="button" className="btn btn-good btn-sm" disabled={busy} onClick={() => respond(i, 'accept')}>Accept</button>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => respond(i, 'decline')}>Decline</button>
                  </span>
                </span>
              </div>
            ))}

            {pane === 'saved' && !saved && <Loading />}
            {pane === 'saved' && saved && saved.length === 0 && (
              <div className="inbox-empty"><span>Your shortlist is empty. Tap the bookmark on any profile to keep it here.</span></div>
            )}
            {pane === 'saved' && saved && saved.map((q) => (
              <Link to={`/profile/${q.id}`} className="conv" key={q.id}>
                <Photo p={q} size="xs" />
                <span className="conv-main">
                  <span className="conv-name">{q.name}{q.age ? `, ${q.age}` : ''}</span>
                  <span className="conv-last">{line(q)}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="inbox-main chat-main">
          {!withId && <div className="inbox-empty"><span>Choose a conversation to read it.</span></div>}
          {withId && error && <div className="inbox-empty"><span>{error}</span></div>}
          {withId && !error && !thread && <Loading />}
          {withId && thread && (
            <>
              <div className="chat-head">
                <button type="button" className="round-btn chat-back" aria-label="Back to all conversations" onClick={() => setParams({})}><Icon name="arrowl" /></button>
                <Photo p={other} size="xs" />
                <div className="chat-who">
                  <Link to={`/profile/${other.id}`} style={{ color: 'inherit' }}><strong>{other.name}{other.age ? `, ${other.age}` : ''}</strong></Link>{other.verified && <VTick />}
                  <div className="muted">{[line(other), other.match_percent !== undefined ? `${other.match_percent}% match` : null].filter(Boolean).join(' • ')}</div>
                </div>
                <Link to={`/profile/${other.id}`} className="btn btn-ghost btn-sm">View profile</Link>
              </div>
              {thread.common && thread.common.length > 0 && (
                <div className="chat-note">
                  <Icon name="spark" size={20} />
                  <span>You both matched on {thread.common.slice(0, 3).map((t, i, all) => (
                    <span key={t}><strong>{t}</strong>{i < all.length - 2 ? ', ' : i === all.length - 2 ? ' and ' : ''}</span>
                  ))}.</span>
                </div>
              )}
              <div className="chat-msgs" ref={endRef}>
                {thread.items.length === 0 && <div className="muted" style={{ margin: 'auto' }}>No messages yet. Start with a namaste.</div>}
                {thread.items.map((m) => (
                  <div key={m.id} className={`msg${m.mine ? ' mine' : ''}`}>{m.text}<time>{formatDate(m.created_at)}, {formatTime(m.created_at)}</time></div>
                ))}
              </div>
              <div className="chat-foot">
                {thread.can_send ? (
                  <>
                    <div className="ice">
                      <span>Icebreakers:</span>
                      {ICEBREAKERS.map((q) => (
                        <button type="button" key={q} className="vchip" onClick={() => { setText(q); if (inputRef.current) inputRef.current.focus(); }}>{q}</button>
                      ))}
                    </div>
                    <form className="chat-form" onSubmit={send}>
                      <input ref={inputRef} type="text" value={text} maxLength={1000} placeholder="Write a warm, thoughtful message…" onChange={(e) => setText(e.target.value)} aria-label="Message" />
                      <button type="submit" className="btn btn-primary"><Icon name="send" size={17} /> Send</button>
                    </form>
                  </>
                ) : (
                  <div className="row-between">
                    <span className="muted"><Icon name="lock" size={15} /> {thread.reason}</span>
                    {/paid/.test(thread.reason) && <Link to="/plans" className="btn btn-primary btn-sm">Upgrade to reply</Link>}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------- edit profile ---------- */

const PROFILE_TABS = [
  ['basic', 'Basic details'], ['religion', 'Religion'], ['career', 'Education and work'], ['family', 'Family'],
  ['about', 'About and lifestyle'], ['partner', 'Partner preferences'], ['contact', 'Contact'],
];
const TAB_FIELDS = {
  basic: ['name', 'profile_for', 'height_cm', 'marital_status', 'mother_tongue', 'state', 'city', 'diet', 'smoke', 'drink'],
  religion: ['religion', 'caste', 'sub_caste', 'gotra', 'manglik', 'rashi', 'birth_time', 'birth_place'],
  career: ['education', 'education_detail', 'profession', 'employed_in', 'company', 'annual_income'],
  family: ['father_occupation', 'mother_occupation', 'brothers', 'sisters', 'family_type', 'family_values', 'family_status', 'family_city'],
  about: ['about', 'interests', 'ideal_sunday', 'looking_for'],
  contact: ['email', 'mobile'],
};
const AGES = Array.from({ length: 53 }, (_, i) => 18 + i);

function EditProfile() {
  const { user, setUser, masters, meta, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const tab = PROFILE_TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'basic';
  const [f, setF] = useState(() => ({ ...user }));
  const [partner, setPartner] = useState(() => ({ ...(user.partner || {}) }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const heights = useMemo(() => heightOptions(meta), [meta]);
  if (!masters) return <Loading />;

  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const inp = (k) => ({ value: f[k] ?? '', onChange: (e) => set(k)(e.target.value) });
  const setP = (k) => (v) => setPartner((x) => ({ ...x, [k]: v }));
  const casteOptions = (() => {
    const from = partner.religion?.length ? partner.religion : ['Hindu'];
    const out = [];
    from.forEach((r) => (masters.castes[r] || []).forEach((c) => { if (c !== 'Other' && !out.includes(c)) out.push(c); }));
    return out;
  })();

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      let u;
      if (tab === 'partner') u = await api('/me/partner', { method: 'PUT', body: partner });
      else {
        const body = {};
        TAB_FIELDS[tab].forEach((k) => { body[k] = f[k] ?? ''; });
        u = await api('/me/profile', { method: 'PUT', body });
      }
      setUser(u); setF({ ...u }); setPartner({ ...(u.partner || {}) });
      toast('Changes saved');
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  const sel = (k, options, placeholder = 'Choose') => <Select value={f[k]} onChange={set(k)} options={options} placeholder={placeholder} />;

  return (
    <>
      <div className="row-between">
        <h1 className="page-title">Edit profile</h1>
        <Link to={`/profile/${user.id}`} className="btn btn-ghost btn-sm"><Icon name="eye" size={15} /> View my profile</Link>
      </div>
      <div className="tabs" role="tablist">
        {PROFILE_TABS.map(([k, label]) => (
          <button type="button" key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setError(''); setParams({ tab: k }); }}>{label}</button>
        ))}
      </div>
      <form className="card stack" onSubmit={save}>
        {error && <div className="form-error" role="alert">{error}</div>}

        {tab === 'basic' && (
          <div className="form-grid">
            <Field label="Full name"><input type="text" maxLength={60} {...inp('name')} /></Field>
            <Field label="Profile created for">{sel('profile_for', masters.profile_for)}</Field>
            <Field label="Height">{sel('height_cm', heights)}</Field>
            <Field label="Marital status">{sel('marital_status', masters.marital_status)}</Field>
            <Field label="Mother tongue">{sel('mother_tongue', masters.mother_tongues)}</Field>
            <Field label="State">{sel('state', Object.keys(masters.states))}</Field>
            <Field label="City">
              <input type="text" maxLength={40} list="edit-city-list" {...inp('city')} />
              <datalist id="edit-city-list">{(masters.states[f.state] || []).map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label="Diet">{sel('diet', masters.diet)}</Field>
            <Field label="Smoking">{sel('smoke', masters.habit)}</Field>
            <Field label="Drinking">{sel('drink', masters.habit)}</Field>
            <Field label="Date of birth" hint="To correct the date of birth or gender, contact support.">
              <input type="text" value={formatDate(user.dob)} disabled />
            </Field>
          </div>
        )}

        {tab === 'religion' && (
          <div className="form-grid">
            <Field label="Religion"><Select value={f.religion} onChange={(v) => setF((x) => ({ ...x, religion: v, caste: '' }))} options={masters.religions} placeholder="Choose" /></Field>
            <Field label="Community (caste)">{sel('caste', masters.castes[f.religion] || [])}</Field>
            <Field label="Sub-caste"><input type="text" maxLength={40} {...inp('sub_caste')} /></Field>
            <Field label="Gotra"><input type="text" maxLength={40} {...inp('gotra')} /></Field>
            <Field label="Manglik">{sel('manglik', masters.manglik)}</Field>
            <Field label="Rashi">{sel('rashi', masters.rashi)}</Field>
            <Field label="Birth time"><input type="time" {...inp('birth_time')} /></Field>
            <Field label="Birth place"><input type="text" maxLength={40} {...inp('birth_place')} /></Field>
          </div>
        )}

        {tab === 'career' && (
          <div className="form-grid">
            <Field label="Highest education">{sel('education', masters.education)}</Field>
            <Field label="College or degree details"><input type="text" maxLength={80} {...inp('education_detail')} /></Field>
            <Field label="Profession">{sel('profession', masters.professions)}</Field>
            <Field label="Employed in">{sel('employed_in', masters.employed_in)}</Field>
            <Field label="Company or organisation"><input type="text" maxLength={80} {...inp('company')} /></Field>
            <Field label="Annual income">{sel('annual_income', masters.income_bands.map((b) => ({ value: b.code, label: b.label })))}</Field>
          </div>
        )}

        {tab === 'family' && (
          <div className="form-grid">
            <Field label="Father's occupation"><input type="text" maxLength={60} {...inp('father_occupation')} /></Field>
            <Field label="Mother's occupation"><input type="text" maxLength={60} {...inp('mother_occupation')} /></Field>
            <Field label="Brothers"><Select value={f.brothers} onChange={set('brothers')} options={[0, 1, 2, 3, 4, 5]} placeholder="Choose" /></Field>
            <Field label="Sisters"><Select value={f.sisters} onChange={set('sisters')} options={[0, 1, 2, 3, 4, 5]} placeholder="Choose" /></Field>
            <Field label="Family type">{sel('family_type', masters.family_type)}</Field>
            <Field label="Family values">{sel('family_values', masters.family_values)}</Field>
            <Field label="Family status">{sel('family_status', masters.family_status)}</Field>
            <Field label="Family lives in"><input type="text" maxLength={40} {...inp('family_city')} /></Field>
          </div>
        )}

        {tab === 'about' && (
          <div className="stack">
            <div className="field">
              <span className="field-label">Interests</span>
              <div className="vchips">
                {masters.interests.map((t) => {
                  const picked = (f.interests || []).includes(t);
                  return (
                    <Chip key={t} on={picked} onClick={() => set('interests')(picked ? f.interests.filter((x) => x !== t) : [...(f.interests || []), t].slice(0, 6))}>{t}</Chip>
                  );
                })}
              </div>
              <span className="field-hint">Pick up to 6. They show as labels on your profile and help others find you. "Non-smoker" and "Vegetarian" come from your smoking and diet answers.</span>
            </div>
            <Field label="My ideal Sunday" hint={`${(f.ideal_sunday || '').length} of 200 characters. One or two lines that show how you like to spend a free day.`}>
              <input type="text" maxLength={200} {...inp('ideal_sunday')} />
            </Field>
            <Field label="What I'm looking for in a partner" hint={`${(f.looking_for || '').length} of 400 characters.`}>
              <textarea style={{ minHeight: 90 }} maxLength={400} {...inp('looking_for')} />
            </Field>
            <Field label="About" hint={`${(f.about || '').length} of 1500 characters. Write about education, work, nature, hobbies and family.`}>
              <textarea style={{ minHeight: 180 }} maxLength={1500} {...inp('about')} />
            </Field>
          </div>
        )}

        {tab === 'partner' && (
          <>
            <div className="form-grid">
              <Field label="Age">
                <div className="pair">
                  <Select value={partner.age_min} onChange={setP('age_min')} options={AGES} placeholder="From" aria-label="Partner age from" />
                  <span className="muted">to</span>
                  <Select value={partner.age_max} onChange={setP('age_max')} options={AGES} placeholder="To" aria-label="Partner age to" />
                </div>
              </Field>
              <Field label="Height">
                <div className="pair">
                  <Select value={partner.height_min} onChange={setP('height_min')} options={heights} placeholder="From" aria-label="Partner height from" />
                  <span className="muted">to</span>
                  <Select value={partner.height_max} onChange={setP('height_max')} options={heights} placeholder="To" aria-label="Partner height to" />
                </div>
              </Field>
              <Field label="Annual income, at least">
                <Select value={partner.income_min} onChange={setP('income_min')} placeholder="Does not matter"
                  options={masters.income_bands.filter((b) => b.code > 0).map((b) => ({ value: b.code, label: b.label }))} />
              </Field>
              <Field label="Manglik">
                <Select value={partner.manglik || 'Any'} onChange={setP('manglik')} options={['Any', ...masters.manglik]} />
              </Field>
            </div>
            {[['marital_status', 'Marital status', masters.marital_status], ['religion', 'Religion', masters.religions],
              ['caste', 'Community (caste)', casteOptions], ['mother_tongue', 'Mother tongue', masters.mother_tongues],
              ['education', 'Education', masters.education], ['profession', 'Profession', masters.professions],
              ['state', 'State', Object.keys(masters.states)], ['diet', 'Diet', masters.diet]].map(([k, label, options]) => (
              <fieldset key={k} style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="field-label" style={{ marginBottom: 6 }}>{label} <span className="muted small">(leave empty for any)</span></legend>
                <div className="checklist-cols">
                  {options.map((o) => {
                    const cur = partner[k] || [];
                    return (
                      <label key={o} className="check">
                        <input type="checkbox" checked={cur.includes(o)} onChange={() => setP(k)(cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o])} />
                        <span>{o}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            <Field label="A few lines about the partner you are looking for">
              <textarea maxLength={600} value={partner.about_partner || ''} onChange={(e) => setP('about_partner')(e.target.value)} />
            </Field>
          </>
        )}

        {tab === 'contact' && (
          <div className="form-grid">
            <Field label="Mobile number" hint="Other members see it only as per your privacy settings."><input type="tel" maxLength={14} {...inp('mobile')} /></Field>
            <Field label="Email"><input type="email" {...inp('email')} /></Field>
          </div>
        )}

        <div className="row-end" style={{ marginTop: 0 }}>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </>
  );
}

/* ---------- photos ---------- */

function Photos() {
  const { user, setUser, toast } = useApp();
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  const upload = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', await shrink(file), 'photo.jpg');
      setUser(await api('/me/photos', { method: 'POST', form }));
      toast('Photo added');
    } catch (err) { toast(err.message, 'err'); }
    setBusy(false);
  };
  const act = async (path, method, text) => {
    try { setUser(await api(path, { method })); toast(text); } catch (err) { toast(err.message, 'err'); }
  };
  const setPrivacy = async (photo) => {
    try { setUser(await api('/me/privacy', { method: 'PUT', body: { photo } })); toast('Photo privacy saved'); } catch (err) { toast(err.message, 'err'); }
  };

  return (
    <>
      <h1 className="page-title">Photos</h1>
      <div className="card stack">
        <div className="row-between">
          <span className="muted">Add up to 6 clear, recent photos. JPG, PNG or WebP. The main photo shows in search.</span>
          <button type="button" className="btn btn-primary" disabled={busy || user.photos.length >= 6} onClick={() => input.current.click()}>
            <Icon name="camera" /> {busy ? 'Uploading…' : 'Add a photo'}
          </button>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hide" onChange={upload} aria-label="Choose a photo" />
        </div>
        {user.photos.length === 0 ? (
          <Empty title="No photos yet"><span>Profiles with a photo get many more interests.</span></Empty>
        ) : (
          <div className="photo-grid">
            {user.photos.map((id) => (
              <div className="photo-item" key={id}>
                <Photo p={user} photoId={id} />
                {id === user.photo ? <span className="pill pill-good">Main photo</span>
                  : <button type="button" className="link-btn" onClick={() => act(`/me/photos/${id}/primary`, 'POST', 'Main photo changed')}>Make main photo</button>}
                <button type="button" className="link-btn" style={{ color: 'var(--danger)' }} onClick={() => act(`/me/photos/${id}`, 'DELETE', 'Photo removed')}>Remove</button>
              </div>
            ))}
          </div>
        )}
        <Field label="Who can see my photos">
          <Select value={user.privacy.photo} onChange={setPrivacy} style={{ maxWidth: 420 }}
            options={[{ value: 'all', label: 'Everyone, including visitors' }, { value: 'members', label: 'Only logged-in members' }, { value: 'accepted', label: 'Only members whose interest I accepted' }]} />
        </Field>
      </div>
    </>
  );
}

/* ---------- membership ---------- */

function Membership() {
  const [history, setHistory] = useState(null);
  useEffect(() => { api('/membership/history').then((r) => setHistory(r.items)).catch(() => setHistory([])); }, []);
  return (
    <>
      <h1 className="page-title">Membership</h1>
      <PlanSummary />
      <div className="card">
        <div className="card-head"><h2>Payments</h2></div>
        {!history && <Loading />}
        {history && history.length === 0 && <p className="muted">No payments yet.</p>}
        {history && history.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Plan</th><th className="num">Amount</th><th>Paid by</th><th>Reference</th></tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}><td>{formatDate(h.paid_at)}</td><td>{h.plan_name}</td><td className="num">{inr(h.amount)}</td>
                    <td>{{ razorpay: 'Online', manual: 'Offline', test: 'Test payment' }[h.gateway] || h.gateway}</td><td>{h.reference}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/* ---------- settings ---------- */

function Settings() {
  const { user, setUser, toast, logout } = useApp();
  const navigate = useNavigate();
  const [pw, setPw] = useState({ current_password: '', new_password: '' });
  const [pwError, setPwError] = useState('');
  const [blocked, setBlocked] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const [delPw, setDelPw] = useState('');
  const [delError, setDelError] = useState('');

  const loadBlocked = useCallback(() => { api('/me/blocked').then((r) => setBlocked(r.items)).catch(() => {}); }, []);
  useEffect(() => { loadBlocked(); }, [loadBlocked]);

  const savePrivacy = async (patch) => {
    try { setUser(await api('/me/privacy', { method: 'PUT', body: patch })); toast('Privacy settings saved'); } catch (e) { toast(e.message, 'err'); }
  };
  const changePw = async (e) => {
    e.preventDefault(); setPwError('');
    try {
      await api('/auth/change-password', { method: 'POST', body: pw });
      setPw({ current_password: '', new_password: '' });
      toast('Password changed');
    } catch (err) { setPwError(err.message); }
  };
  const unblock = async (p) => {
    try { await api(`/profiles/${p.id}/block`, { method: 'DELETE' }); toast('Member unblocked'); loadBlocked(); } catch (e) { toast(e.message, 'err'); }
  };
  const remove = async () => {
    setDelError('');
    try {
      await api('/me/delete', { method: 'POST', body: { password: delPw } });
      logout(); toast('Your profile has been deleted'); navigate('/');
    } catch (e) { setDelError(e.message); }
  };

  return (
    <>
      <h1 className="page-title">Settings</h1>
      <div className="card stack">
        <h2>Privacy</h2>
        <div className="form-grid">
          <Field label="Who can see my photos">
            <Select value={user.privacy.photo} onChange={(v) => savePrivacy({ photo: v })}
              options={[{ value: 'all', label: 'Everyone, including visitors' }, { value: 'members', label: 'Only logged-in members' }, { value: 'accepted', label: 'Only members whose interest I accepted' }]} />
          </Field>
          <Field label="Who can see my mobile number and email">
            <Select value={user.privacy.contact} onChange={(v) => savePrivacy({ contact: v })}
              options={[{ value: 'premium', label: 'Paid members' }, { value: 'accepted', label: 'Paid members whose interest I accepted' }, { value: 'hidden', label: 'Nobody. I will share it myself in chat' }]} />
          </Field>
        </div>
        <Toggle checked={user.hidden} onChange={(v) => savePrivacy({ hidden: v })} label="Hide my profile from search for now" />
      </div>

      <form className="card stack" onSubmit={changePw}>
        <h2>Change password</h2>
        {pwError && <div className="form-error" role="alert">{pwError}</div>}
        <div className="form-grid">
          <Field label="Current password"><input type="password" autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} required /></Field>
          <Field label="New password" hint="At least 8 characters."><input type="password" autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} required /></Field>
        </div>
        <div className="row-end" style={{ marginTop: 0 }}><button type="submit" className="btn btn-primary">Change password</button></div>
      </form>

      <div className="card">
        <div className="card-head"><h2>Blocked members</h2></div>
        {blocked.length === 0 ? <p className="muted">You have not blocked anyone.</p> : blocked.map((p) => (
          <div className="list-row" key={p.id}>
            <Photo p={p} size="xs" />
            <div className="grow"><span className="name">{p.name}</span> <span className="muted small">{p.profile_id}</span></div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => unblock(p)}>Unblock</button>
          </div>
        ))}
      </div>

      <div className="card stack">
        <h2>Delete profile</h2>
        <p className="muted" style={{ margin: 0 }}>Found your match, or want to leave? Deleting removes your profile, photos, interests and messages for good.</p>
        <div><button type="button" className="btn btn-danger" onClick={() => setDeleting(true)}><Icon name="trash" /> Delete my profile</button></div>
      </div>

      {deleting && (
        <Confirm title="Delete your profile?" yesLabel="Delete profile for good" danger onYes={remove} onClose={() => setDeleting(false)}>
          <p>This cannot be undone. Your profile, photos, interests and messages will be removed.</p>
          {delError && <div className="form-error" role="alert" style={{ marginBottom: 10 }}>{delError}</div>}
          <Field label="Enter your password to confirm">
            <input type="password" value={delPw} onChange={(e) => setDelPw(e.target.value)} autoComplete="current-password" />
          </Field>
        </Confirm>
      )}
    </>
  );
}

/* ---------- shell ---------- */

export default function Dashboard() {
  const { user, logout } = useApp();
  const navigate = useNavigate();
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  const c = user.counts;
  const link = (to, icon, label, count, end) => (
    <NavLink to={to} end={end}><Icon name={icon} size={17} /> {label}{count > 0 && <span className="count">{count}</span>}</NavLink>
  );
  return (
    <div className="wrap shell">
      <nav className="side" aria-label="My account">
        <div className="side-head">{user.name}<br />{user.profile_id}</div>
        {link('/my', 'home', 'Overview', 0, true)}
        {link('/my/matches', 'heart', 'My matches')}
        {link('/my/interests', 'mail', 'Interests', c.interests_pending)}
        {link('/my/messages', 'chat', 'Messages', c.unread_messages)}
        {link('/my/shortlist', 'star', 'Shortlist')}
        {link('/my/visitors', 'eye', 'Profile views')}
        {link('/my/profile', 'edit', 'Edit profile')}
        {link('/my/photos', 'camera', 'Photos')}
        {link('/my/membership', 'crown', 'Membership')}
        {link('/my/settings', 'lock', 'Settings')}
        {IS_APP && <button type="button" className="side-logout" onClick={() => { logout(); navigate('/'); }}><Icon name="logout" size={17} /> Log out</button>}
      </nav>
      <div className="stack">
        {user.status === 'pending' && (
          <div className="banner"><span><Icon name="clock" size={16} /> Your profile is with our team for approval. You can complete it and browse meanwhile. It will appear in search once approved.</span></div>
        )}
        {user.status === 'rejected' && (
          <div className="banner banner-bad">
            <span><strong>Your profile needs changes before approval.</strong> {user.reject_reason} Edit and save your profile to send it for review again.</span>
            <Link to="/my/profile" className="btn btn-ghost btn-sm">Edit profile</Link>
          </div>
        )}
        {user.hidden && <div className="banner"><span>Your profile is hidden from search.</span><Link to="/my/settings" className="btn btn-ghost btn-sm">Change in settings</Link></div>}
        <Routes>
          <Route index element={<Overview />} />
          <Route path="matches" element={<Matches />} />
          <Route path="interests" element={<Interests />} />
          <Route path="messages" element={<Messages />} />
          <Route path="shortlist" element={<Shortlist />} />
          <Route path="visitors" element={<Visitors />} />
          <Route path="profile" element={<EditProfile />} />
          <Route path="photos" element={<Photos />} />
          <Route path="membership" element={<Membership />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/my" replace />} />
        </Routes>
      </div>
    </div>
  );
}
