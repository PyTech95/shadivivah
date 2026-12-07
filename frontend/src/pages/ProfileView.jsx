import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app';
import { Badges, Empty, Field, Icon, Loading, Modal, Photo, Select, useInterest } from '../components';
import { brideOrGroom, cmToFeet, incomeLabel, timeAgo } from '../format';

function Rows({ rows }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0));
  if (!shown.length) return <p className="muted">Not added yet.</p>;
  return (
    <dl className="dl">
      {shown.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{Array.isArray(v) ? v.join(', ') : v}</dd></div>)}
    </dl>
  );
}

export default function ProfileView() {
  const { id } = useParams();
  const { user, meta, site, toast, handleLimit, refresh } = useApp();
  const navigate = useNavigate();
  const sendInterest = useInterest();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [limit, setLimit] = useState(null);
  const [active, setActive] = useState(null);
  const [reporting, setReporting] = useState(false);
  const [report, setReport] = useState({ reason: '', details: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null); setLimit(null);
    try {
      const r = await api(`/profiles/${id}`);
      setData(r);
      setActive(r.profile.photo || r.profile.photos[0] || null);
      refresh();
    } catch (e) {
      setData(null);
      if (e.status === 402) setLimit(e); else setError(e.message);
    }
  }, [id, refresh]);

  useEffect(() => { setData(null); load(); window.scrollTo({ top: 0 }); }, [load]);

  if (limit) {
    return (
      <div className="wrap section">
        <Empty title={`You have opened all ${site.free_profile_views} profiles in the free plan`}>
          <span>Upgrade to open unlimited profiles, see contact details and chat with your matches. Profiles you already opened stay available.</span>
          <div className="row">
            <Link to="/plans" className="btn btn-primary">See membership plans</Link>
            <Link to="/my/visitors" className="btn btn-ghost">Profiles I opened</Link>
          </div>
        </Empty>
      </div>
    );
  }
  if (error) {
    return (
      <div className="wrap section">
        <Empty title="Profile not available"><span>{error}</span><Link to="/search" className="btn btn-ghost">Back to search</Link></Empty>
      </div>
    );
  }
  if (!data) return <div className="wrap section"><Loading label="Opening profile" /></div>;

  const p = data.profile;
  const rel = data.relation;
  const views = data.views;
  const partner = p.partner || {};
  const act = async (fn, okText) => {
    setBusy(true);
    try { await fn(); if (okText) toast(okText); await load(); } catch (e) { if (!handleLimit(e)) toast(e.message, 'err'); }
    setBusy(false);
  };
  const toggleShortlist = () => act(
    () => api(`/shortlist/${p.id}`, { method: rel.shortlisted ? 'DELETE' : 'POST' }),
    rel.shortlisted ? 'Removed from shortlist' : 'Added to shortlist',
  );
  const seeContact = () => act(() => api(`/profiles/${p.id}/contact`, { method: 'POST' }));
  const respond = (action) => act(
    () => api(`/interests/${rel.interest.id}/respond`, { method: 'POST', body: { action } }),
    action === 'accept' ? 'Interest accepted' : 'Interest declined',
  );
  const withdraw = () => act(() => api(`/interests/${rel.interest.id}`, { method: 'DELETE' }), 'Interest withdrawn');
  const toggleBlock = () => act(
    () => api(`/profiles/${p.id}/block`, { method: rel.blocked ? 'DELETE' : 'POST' }),
    rel.blocked ? 'Member unblocked' : 'Member blocked. They can no longer contact you.',
  );
  const submitReport = async (e) => {
    e.preventDefault();
    try {
      await api(`/profiles/${p.id}/report`, { method: 'POST', body: report });
      setReporting(false); setReport({ reason: '', details: '' });
      toast('Report sent to our team');
    } catch (err) { toast(err.message, 'err'); }
  };

  const it = rel.interest;
  const isAdmin = user.role === 'admin';

  return (
    <div className="wrap section">
      {rel.own && (
        <div className="banner" style={{ marginBottom: 20 }}>
          <span>This is how other members see your profile.</span>
          <Link to="/my/profile" className="btn btn-ghost btn-sm"><Icon name="edit" size={15} /> Edit profile</Link>
        </div>
      )}
      {!rel.own && !isAdmin && !views.unlimited && (
        <div className="banner" style={{ marginBottom: 20 }}>
          <span>You have opened <strong>{Math.min(views.used, views.limit)} of {views.limit}</strong> free profiles.</span>
          <Link to="/plans" className="btn btn-ghost btn-sm">Upgrade for unlimited profiles</Link>
        </div>
      )}

      <div className="profile-top">
        <div>
          <Photo p={p} size="lg" photoId={active} />
          {p.photos.length > 1 && (
            <div className="thumbs">
              {p.photos.map((ph) => (
                <button type="button" key={ph} className={ph === active ? 'on' : ''} onClick={() => setActive(ph)} aria-label="Show this photo">
                  <Photo p={p} size="xs" photoId={ph} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="row" style={{ marginBottom: 6 }}>
            <span className="muted">{brideOrGroom(p.gender)} profile {p.profile_id}</span>
            <Badges p={p} />
          </div>
          <h1 className="profile-name">{p.name}</h1>
          <ul className="profile-key">
            {[p.age && `${p.age} years`, cmToFeet(p.height_cm), p.marital_status, [p.religion, p.caste].filter(Boolean).join(', '),
              p.mother_tongue, p.profession, [p.city, p.state].filter(Boolean).join(', ')].filter(Boolean).map((x) => <li key={x}>{x}</li>)}
          </ul>
          <div className="muted small">
            {p.profile_for && p.profile_for !== 'Self' ? `Profile managed by family (${p.profile_for.toLowerCase()})` : 'Profile managed by self'}
            {p.last_active ? `, active ${timeAgo(p.last_active)}` : ''}
          </div>

          {!rel.own && !isAdmin && (
            <div className="row" style={{ marginTop: 18 }}>
              {!it && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => sendInterest(p.id, load)}><Icon name="heart" /> Send interest</button>}
              {it && it.status === 'pending' && it.direction === 'sent' && (
                <>
                  <span className="pill pill-warn"><Icon name="clock" size={14} /> Interest sent, waiting for reply</span>
                  <button type="button" className="link-btn" disabled={busy} onClick={withdraw}>Withdraw</button>
                </>
              )}
              {it && it.status === 'pending' && it.direction === 'received' && (
                <>
                  <button type="button" className="btn btn-good" disabled={busy} onClick={() => respond('accept')}><Icon name="check" /> Accept interest</button>
                  <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => respond('decline')}>Decline</button>
                </>
              )}
              {it && it.status === 'accepted' && <span className="pill pill-good"><Icon name="check" size={14} /> Interest accepted</span>}
              {it && it.status === 'declined' && <span className="pill">{it.direction === 'sent' ? 'Interest not accepted' : 'You declined this interest'}</span>}
              {it && it.status === 'accepted' && (
                <button type="button" className="btn btn-ghost" onClick={() => (rel.can_chat ? navigate(`/my/messages?with=${p.id}`) : handleLimit({ status: 402, code: 'chat_locked', message: rel.chat_reason }))}>
                  <Icon name="chat" /> Chat
                </button>
              )}
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={toggleShortlist} aria-pressed={rel.shortlisted}>
                <Icon name="star" /> {rel.shortlisted ? 'Shortlisted' : 'Shortlist'}
              </button>
            </div>
          )}

          {data.match && (
            <div className="match-box">
              <div><div className="match-num">{data.match.percent}%</div><div className="small">match with your preferences</div></div>
              <div className="match-checks">
                {data.match.checks.map((c) => (
                  <span key={c.label} className={`pill ${c.ok ? 'pill-good' : ''}`}><Icon name={c.ok ? 'check' : 'x'} size={13} /> {c.label}</span>
                ))}
              </div>
            </div>
          )}

          {!rel.own && (
            <div className="contact-box">
              {rel.contact ? (
                <div>
                  <strong>Contact details</strong>
                  <div className="row" style={{ marginTop: 4 }}>
                    {rel.contact.mobile && <span><Icon name="phone" size={15} /> {rel.contact.mobile}</span>}
                    {rel.contact.email && <span><Icon name="mail" size={15} /> {rel.contact.email}</span>}
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <strong><Icon name="lock" size={15} /> Mobile number and email are hidden</strong>
                    <div className="small muted">
                      {rel.contact_rule === 'hidden' && 'This member keeps contact details private. Send an interest and chat on the site.'}
                      {rel.contact_rule === 'accepted' && 'This member shares contact details only after accepting an interest.'}
                      {rel.contact_rule === 'premium' && (site.launch_free_mode
                        ? 'Contact details open once your interest is accepted.'
                        : `Paid members can see them.${user.membership?.paid ? ` You have ${user.membership.contact_views_left} contact views left.` : ''}`)}
                    </div>
                  </div>
                  {rel.contact_rule !== 'hidden' && (
                    <button type="button" className="btn btn-accent btn-sm" disabled={busy} onClick={seeContact}>See contact details</button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div style={{ marginTop: 32 }}>
        <section className="psection">
          <h2>About {rel.own ? 'me' : (p.name || '').split(' ')[0]}</h2>
          {p.about ? <p className="about-text">{p.about}</p> : <p className="muted">Not added yet.</p>}
        </section>
        <section className="psection">
          <h2>Basic details</h2>
          <Rows rows={[
            ['Age', p.age && `${p.age} years`], ['Height', p.height_cm && `${cmToFeet(p.height_cm)} (${p.height_cm} cm)`],
            ['Marital status', p.marital_status], ['Mother tongue', p.mother_tongue], ['Lives in', [p.city, p.state].filter(Boolean).join(', ')],
            ['Diet', p.diet], ['Smoking', p.smoke], ['Drinking', p.drink],
          ]} />
        </section>
        <section className="psection">
          <h2>Religion and community</h2>
          <Rows rows={[
            ['Religion', p.religion], ['Community (caste)', p.caste], ['Sub-caste', p.sub_caste], ['Gotra', p.gotra],
            ['Manglik', p.manglik], ['Rashi', p.rashi], ['Birth time', p.birth_time], ['Birth place', p.birth_place],
          ]} />
        </section>
        <section className="psection">
          <h2>Education and career</h2>
          <Rows rows={[
            ['Education', p.education], ['College / details', p.education_detail], ['Profession', p.profession],
            ['Employed in', p.employed_in], ['Company', p.company], ['Annual income', incomeLabel(p.annual_income, meta)],
          ]} />
        </section>
        <section className="psection">
          <h2>Family</h2>
          <Rows rows={[
            ['Father', p.father_occupation], ['Mother', p.mother_occupation],
            ['Brothers', p.brothers === null || p.brothers === undefined ? null : String(p.brothers)],
            ['Sisters', p.sisters === null || p.sisters === undefined ? null : String(p.sisters)],
            ['Family type', p.family_type], ['Family values', p.family_values], ['Family status', p.family_status], ['Family lives in', p.family_city],
          ]} />
        </section>
        <section className="psection">
          <h2>Partner preferences</h2>
          {partner.about_partner && <p className="about-text">{partner.about_partner}</p>}
          <Rows rows={[
            ['Age', (partner.age_min || partner.age_max) && `${partner.age_min || 18} to ${partner.age_max || 70} years`],
            ['Height', (partner.height_min || partner.height_max) && `${partner.height_min ? cmToFeet(partner.height_min) : 'Any'} to ${partner.height_max ? cmToFeet(partner.height_max) : 'any'}`],
            ['Marital status', partner.marital_status], ['Religion', partner.religion], ['Community', partner.caste],
            ['Mother tongue', partner.mother_tongue], ['Education', partner.education], ['Profession', partner.profession],
            ['Income from', partner.income_min ? incomeLabel(partner.income_min, meta) : null], ['State', partner.state],
            ['Diet', partner.diet], ['Manglik', partner.manglik && partner.manglik !== 'Any' ? partner.manglik : null],
          ]} />
        </section>

        {!rel.own && !isAdmin && (
          <div className="row" style={{ borderTop: '1px solid var(--line)', paddingTop: 18 }}>
            <button type="button" className="link-btn" onClick={() => setReporting(true)}><Icon name="flag" size={14} /> Report this profile</button>
            <button type="button" className="link-btn" onClick={toggleBlock}><Icon name="ban" size={14} /> {rel.blocked ? 'Unblock this member' : 'Block this member'}</button>
          </div>
        )}
      </div>

      {reporting && (
        <Modal title="Report this profile" onClose={() => setReporting(false)}>
          <form className="stack" onSubmit={submitReport}>
            <Field label="What is wrong?">
              <Select value={report.reason} onChange={(v) => setReport({ ...report, reason: v })} options={meta.report_reasons} placeholder="Choose a reason" required />
            </Field>
            <Field label="Details" hint="Anything that helps our team check, such as what was said or asked.">
              <textarea value={report.details} maxLength={1000} onChange={(e) => setReport({ ...report, details: e.target.value })} />
            </Field>
            <div className="row-end">
              <button type="button" className="btn btn-ghost" onClick={() => setReporting(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Send report</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
