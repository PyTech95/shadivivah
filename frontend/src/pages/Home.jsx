import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, photoUrl, siteImageUrl, toQuery } from '../api';
import { useApp } from '../app';
import { CardPhoto, Chip, Field, Icon, MatchPill, Segmented, Select, VTick, useInterest } from '../components';
import { cmToFeet, formatDate } from '../format';

const AGES = Array.from({ length: 53 }, (_, i) => 18 + i);
const QUICK_TAGS = ['Non-smoker', 'Fitness & outdoors', 'Pet friendly', 'Vegetarian'];
const SAMPLE_TIP = 'Placeholder added to show how the site looks. Not a real customer.';
const EMPTY = { featured: [], cities: [], stories: [], plans: [], testimonials: [], images: { hero: [], journey: null, insta: [] } };

/* ---------- small helpers ---------- */

// Blocks marked data-reveal fade and slide in the first time they scroll into view.
function useReveal(dep) {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !('IntersectionObserver' in window)) return undefined;
    root.classList.add('reveal-on');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
    root.querySelectorAll('[data-reveal]:not(.in)').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [dep]);
  return ref;
}

// A thin reading-progress line under the header and a back-to-top button once the visitor has scrolled a while.
function ScrollExtras({ lifted }) {
  const bar = useRef(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
      setShow(window.scrollY > 700);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return (
    <>
      <div className="scroll-bar" aria-hidden="true"><span ref={bar} /></div>
      <button type="button" className={`to-top${show ? ' on' : ''}${lifted ? ' lifted' : ''}`} aria-label="Back to top" tabIndex={show ? 0 : -1}
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><Icon name="up" /></button>
    </>
  );
}

/* ---------- hero ---------- */

// Quick finder: pick who, where and what matters, see how many profiles fit, then open them in Discover.
function QuickFinder({ cities, user }) {
  const navigate = useNavigate();
  const [f, setF] = useState({ gender: user?.gender === 'female' ? 'male' : 'female', city: '', age_min: '', age_max: '', lifestyle: ['Non-smoker'] });
  const [count, setCount] = useState(null);
  const query = useMemo(() => toQuery({ gender: f.gender, city: f.city, age_min: f.age_min, age_max: f.age_max, lifestyle: f.lifestyle }), [f]);
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api(`/search?${query}&verified_only=true&page_size=1`).then((r) => { if (alive) setCount(r.total); }).catch(() => { if (alive) setCount(null); });
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [query]);
  const toggle = (tag) => setF((x) => ({ ...x, lifestyle: x.lifestyle.includes(tag) ? x.lifestyle.filter((t) => t !== tag) : [...x.lifestyle, tag] }));
  return (
    <form className="finder" onSubmit={(e) => { e.preventDefault(); navigate(`/search?${query}`); }}>
      <div className="finder-head">
        <h2>Quick match finder</h2>
        <Segmented label="Looking for" value={f.gender} onChange={(v) => setF({ ...f, gender: v })}
          options={[{ value: 'female', label: 'Bride' }, { value: 'male', label: 'Groom' }]} />
      </div>
      <div className="finder-row">
        <Field label="City">
          <Select value={f.city} onChange={(v) => setF({ ...f, city: v })} options={cities} placeholder="All cities" />
        </Field>
        <Field label="Age">
          <div className="pair">
            <Select value={f.age_min} onChange={(v) => setF({ ...f, age_min: v })} options={AGES} placeholder="From" aria-label="Age from" />
            <span className="muted">to</span>
            <Select value={f.age_max} onChange={(v) => setF({ ...f, age_max: v })} options={AGES} placeholder="To" aria-label="Age to" />
          </div>
        </Field>
      </div>
      <div>
        <span className="field-label" style={{ display: 'block', marginBottom: 10 }}>Pick your non-negotiables</span>
        <div className="vchips">{QUICK_TAGS.map((t) => <Chip key={t} on={f.lifestyle.includes(t)} onClick={() => toggle(t)}>{t}</Chip>)}</div>
      </div>
      <div className="finder-foot">
        <button type="submit" className="btn btn-primary"><Icon name="heart" /> See matching profiles</button>
        <span className="finder-count" aria-live="polite">
          {count === null ? '' : count === 0 ? 'No verified profiles for this mix yet' : `${count} verified ${count === 1 ? 'profile' : 'profiles'}${f.city ? ` in ${f.city}` : ''}`}
        </span>
      </div>
    </form>
  );
}

function HeroPhoto({ ids }) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (ids.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setCurrent((x) => (x + 1) % ids.length), 6000);
    return () => clearInterval(t);
  }, [ids.length]);
  const shown = ids.length ? current % ids.length : 0;
  return (
    <div className="hero2-card" data-reveal="right">
      <div className="hero2-photo">
        {ids.map((id, n) => <img key={id} src={siteImageUrl(id)} alt="" className={n === shown ? 'on' : ''} />)}
        {ids.length > 1 && (
          <div className="hero2-dots">
            {ids.map((id, n) => (
              <button type="button" key={id} className={n === shown ? 'on' : ''} aria-label={`Show photo ${n + 1} of ${ids.length}`}
                aria-pressed={n === shown} onClick={() => setCurrent(n)} />
            ))}
          </div>
        )}
      </div>
      <div className="hero2-cap">
        <span className="cap-icon" aria-hidden="true"><Icon name="okc" size={24} /></span>
        <span className="grow"><strong>Lifestyle first, family always</strong>Match on how you live, then bring both families in.</span>
        <span className="mpill">Free to join</span>
      </div>
    </div>
  );
}

/* ---------- featured matches ---------- */

function FeaturedMatches({ featured, user }) {
  const navigate = useNavigate();
  const sendInterest = useInterest();
  const { toast } = useApp();
  const [tag, setTag] = useState('');
  const [who, setWho] = useState('');
  const [at, setAt] = useState(0);
  const [sent, setSent] = useState(new Set());
  const [saved, setSaved] = useState(new Set());

  // the lifestyle labels that the featured profiles actually carry, most common first
  const tags = useMemo(() => {
    const n = {};
    featured.forEach((p) => (p.lifestyle || []).forEach((t) => { n[t] = (n[t] || 0) + 1; }));
    return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 5);
  }, [featured]);
  const list = useMemo(() => featured.filter((p) => (!tag || (p.lifestyle || []).includes(tag))
    && (!who || (who === 'self' ? p.profile_for === 'Self' : p.profile_for !== 'Self'))), [featured, tag, who]);
  useEffect(() => { setAt(0); }, [tag, who]);
  const p = list.length ? list[at % list.length] : null;
  const step = (d) => setAt((x) => (x + d + list.length) % list.length);

  const shortlist = async () => {
    if (!user) { navigate('/login'); return; }
    try {
      const has = saved.has(p.id);
      await api(`/shortlist/${p.id}`, { method: has ? 'DELETE' : 'POST' });
      const next = new Set(saved);
      if (has) next.delete(p.id); else next.add(p.id);
      setSaved(next);
      toast(has ? 'Removed from shortlist' : 'Added to shortlist');
    } catch (e) { toast(e.message, 'err'); }
  };
  const member = !user || user.role === 'user';

  return (
    <section className="section section-blush">
      <div className="wrap live-grid">
        <div data-reveal="left">
          <h2 className="section-title">Discover matches by how you actually live</h2>
          <p className="section-sub">Toggle what matters to your day-to-day life and preview verified profiles.</p>
          <div className="vibe-card">
            <h3>Lifestyle and vibe</h3>
            <div className="vchips">
              <Chip on={!tag} onClick={() => setTag('')}>All curated</Chip>
              {tags.map((t) => <Chip key={t} on={tag === t} onClick={() => setTag(tag === t ? '' : t)}>{t}</Chip>)}
            </div>
            <div className="vibe-row">
              <div><strong>Who manages the profile</strong><span className="muted small">Self-managed first, family when you are ready</span></div>
              <Segmented label="Profile managed by" value={who} onChange={setWho}
                options={[{ value: '', label: 'Anyone' }, { value: 'self', label: 'Self' }, { value: 'family', label: 'Family' }]} />
            </div>
          </div>
          <div className="live-nav">
            <span aria-live="polite">{list.length ? `Showing ${(at % list.length) + 1} of ${list.length} featured ${list.length === 1 ? 'match' : 'matches'}` : 'No featured profile fits this mix'}</span>
            <span className="row">
              <button type="button" className="round-btn" aria-label="Previous profile" disabled={list.length < 2} onClick={() => step(-1)}><Icon name="arrowl" /></button>
              <button type="button" className="round-btn" aria-label="Next profile" disabled={list.length < 2} onClick={() => step(1)}><Icon name="arrowr" /></button>
            </span>
          </div>
        </div>

        <div data-reveal="right">
          {!p && (
            <div className="vibe-card" style={{ alignItems: 'flex-start' }}>
              <h3>Nothing here for this mix</h3>
              <span className="muted">Switch a chip off, or open Discover to search every profile.</span>
              <Link to="/search" className="btn btn-primary">Open Discover</Link>
            </div>
          )}
          {p && (
            <article className="feature-card" key={p.id}>
              <Link to={`/profile/${p.id}`} className={`feature-photo${p.gender === 'male' ? ' m' : ''}`} aria-label={`Open profile of ${p.name}`}><CardPhoto p={p} /></Link>
              <div className="feature-body">
                <div className="feature-top">
                  <div style={{ minWidth: 0 }}>
                    <Link to={`/profile/${p.id}`} className="fname">{p.name}{p.age ? `, ${p.age}` : ''}</Link>{p.verified && <VTick />}
                    <div className="fline">{[p.profession, p.city, cmToFeet(p.height_cm)].filter(Boolean).join(' • ')}</div>
                  </div>
                  <MatchPill value={p.match_percent} />
                </div>
                {p.prompt && <div className="prompt-box"><span className="prompt-label">My ideal Sunday</span>{p.prompt}</div>}
                <div className="tags">{(p.lifestyle || []).slice(0, 4).map((t) => <span className="tag" key={t}>{t}</span>)}</div>
                <div className="feature-actions">
                  <button type="button" className="round-btn" aria-label="Skip to the next profile" disabled={list.length < 2} onClick={() => step(1)}><Icon name="x" /></button>
                  {member && (
                    <button type="button" className={`round-btn${saved.has(p.id) ? ' on' : ''}`} aria-pressed={saved.has(p.id)}
                      aria-label={saved.has(p.id) ? 'Remove from shortlist' : 'Add to shortlist'} onClick={shortlist}><Icon name="bookmark" /></button>
                  )}
                  {member
                    ? <button type="button" className="btn btn-primary" disabled={sent.has(p.id)} onClick={() => sendInterest(p.id, () => setSent(new Set([...sent, p.id])))}>
                      <Icon name="heart" /> {sent.has(p.id) ? 'Interest sent' : 'Send interest'}</button>
                    : <Link to={`/profile/${p.id}`} className="btn btn-primary">View profile</Link>}
                </div>
              </div>
            </article>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------- trust, stories, testimonials ---------- */

const TRUST = [
  ['shield', 'Checked before going live', 'Our team reviews every new profile before others can see it, and verified profiles carry a green tick. You can report or block anyone.'],
  ['lock', 'Your privacy, your rules', 'Keep your mobile number hidden and choose who can see your photos. Contact details open only the way you allow.'],
  ['users', 'Invite family when ready', 'Connect directly first, then send a profile link to your parents when it feels right.'],
];

function StoryCard({ s, side }) {
  return (
    <div className="story-slot" data-reveal={side}>
      <article className="story-card">
        <div className="story-photo">
          {s.photo
            ? <img src={siteImageUrl(s.photo)} alt={s.is_sample ? 'Sample wedding photo' : `${s.bride_name} and ${s.groom_name}`} loading="lazy" />
            : <div className="story-nophoto" aria-hidden="true"><Icon name="heart" size={46} /></div>}
          {s.is_sample && <span className="badge badge-sample on-photo" title={SAMPLE_TIP}>Sample</span>}
        </div>
        <div className="story-body">
          <h3>{s.bride_name} &amp; {s.groom_name}</h3>
          <div className="muted">{[s.city, s.wedding_date ? `Married ${formatDate(s.wedding_date)}` : null].filter(Boolean).join(' • ')}</div>
          <p>"{s.story.length > 220 ? `${s.story.slice(0, 220)}…` : s.story}"</p>
        </div>
      </article>
    </div>
  );
}

/* ---------- free and paid membership, quick registration ---------- */

// What a free member and a paid member can do. Built from the live settings and plans, so it never promises more than the site gives.
function benefitRows(site, plans) {
  const paid = (plans || []).filter((p) => p.code !== 'free');
  const every = (k) => paid.length > 0 && paid.every((p) => p[k]);
  const some = (k) => paid.some((p) => p[k]);
  const open = site.launch_free_mode;
  const rows = [
    ['Create a profile with photos', true, true],
    ['Search with every filter', true, true],
    ['Shortlist profiles and send interests', open || !(site.free_daily_interests > 0) ? 'Unlimited' : `${site.free_daily_interests} interests a day`, 'Unlimited'],
    ['Open full profiles', open ? 'Unlimited' : `${site.free_profile_views} profiles`, 'Unlimited'],
    ['See mobile number and email', open ? 'After interest is accepted' : false, true],
    ['Chat after an interest is accepted', !!open, every('can_message') || !paid.length ? true : some('can_message') ? 'On selected plans' : false],
  ];
  if (some('featured_listing')) rows.push(['Profile shown higher in search', false, every('featured_listing') ? true : 'On selected plans']);
  return rows;
}

function BenefitCell({ v }) {
  if (v === true) return <span className="yes"><Icon name="check" size={18} /><span className="sr">Yes</span></span>;
  if (v === false) return <span className="no"><Icon name="minus" size={18} /><span className="sr">No</span></span>;
  return <span>{v}</span>;
}

function QuickRegister({ masters }) {
  const navigate = useNavigate();
  const [f, setF] = useState({ profile_for: 'Self', gender: 'female', name: '', mobile: '' });
  const [error, setError] = useState('');
  const pickFor = (v) => {
    const g = { Son: 'male', Brother: 'male', Daughter: 'female', Sister: 'female' }[v];
    setF((x) => ({ ...x, profile_for: v, gender: g || x.gender }));
  };
  const submit = (e) => {
    e.preventDefault();
    if (f.name.trim().length < 2) { setError('Enter the full name.'); return; }
    if (!/^[6-9]\d{9}$/.test(f.mobile.replace(/\D/g, '').slice(-10))) { setError('Enter a valid 10-digit mobile number.'); return; }
    navigate('/register', { state: { prefill: { ...f, name: f.name.trim() } } });
  };
  return (
    <form className="quick-reg" onSubmit={submit} noValidate>
      <h3>Start your free profile</h3>
      <p className="quick-sub">Begin here and finish in about three minutes.</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      <Field label="This profile is for">
        <Select value={f.profile_for} onChange={pickFor} options={masters?.profile_for || ['Self']} />
      </Field>
      <Segmented label="Bride or groom" value={f.gender} onChange={(v) => setF((x) => ({ ...x, gender: v }))}
        options={[{ value: 'female', label: 'Bride' }, { value: 'male', label: 'Groom' }]} />
      <Field label={f.profile_for === 'Self' ? 'Your full name' : 'Full name of the bride or groom'}>
        <input type="text" value={f.name} maxLength={60} autoComplete="name" onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} />
      </Field>
      <Field label="Mobile number">
        <input type="tel" value={f.mobile} maxLength={14} inputMode="numeric" autoComplete="tel" onChange={(e) => setF((x) => ({ ...x, mobile: e.target.value }))} />
      </Field>
      <button type="submit" className="btn btn-primary btn-block">Continue registration <Icon name="arrowr" size={18} /></button>
      <span className="quick-note"><Icon name="lock" size={14} /> Your number stays hidden until you choose to share it.</span>
    </form>
  );
}

function JoinSection({ site, plans, masters, user }) {
  const rows = benefitRows(site, plans);
  const m = user?.membership;
  return (
    <section className="section" id="membership">
      <div className="wrap join-grid">
        <div data-reveal="left">
          <h2 className="section-title">Free and paid membership</h2>
          <p className="section-sub">
            {site.launch_free_mode
              ? 'Launch offer: every feature is free for all members right now. Paid plans start when the offer ends.'
              : 'Registration is free. Upgrade only when you want to open more profiles and speak to families directly.'}
          </p>
          <div className="compare" role="table" aria-label="What free and paid members can do">
            <div className="compare-row compare-head" role="row">
              <span role="columnheader">Benefit</span>
              <span role="columnheader">Free member</span>
              <span role="columnheader" className="paid"><Icon name="crown" size={16} /> Paid member</span>
            </div>
            {rows.map(([label, free, paid], i) => (
              <div className="compare-row" role="row" key={label} style={{ animationDelay: `${0.15 + i * 0.08}s` }}>
                <span role="cell">{label}</span>
                <span role="cell"><BenefitCell v={free} /></span>
                <span role="cell" className="paid"><BenefitCell v={paid} /></span>
              </div>
            ))}
          </div>
          <Link to="/plans" className="btn btn-ghost" style={{ marginTop: 22 }}>See plans and prices</Link>
        </div>
        <div data-reveal="right" className="join-side">
          {!user && <QuickRegister masters={masters} />}
          {user && (
            <div className="quick-reg quick-member">
              <h3>{user.role === 'admin' ? 'Admin account' : `You are on the ${m?.paid ? m.plan_name : 'Free'} plan`}</h3>
              <p className="quick-sub">
                {user.role === 'admin' ? 'Manage plans, prices and offers from the admin panel.'
                  : m?.paid ? 'Unlimited profiles, contact details and chat are open for you.'
                    : 'Upgrade to open unlimited profiles, see contact details and chat.'}
              </p>
              <Link to={user.role === 'admin' ? '/admin/plans' : '/plans'} className="btn btn-primary btn-block">
                {user.role === 'admin' ? 'Manage plans' : m?.paid ? 'View membership plans' : 'See plans and prices'}
              </Link>
              {user.role !== 'admin' && <Link to="/my/matches" className="btn btn-ghost btn-block">See my matches</Link>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------- Instagram photos ---------- */

function InstaSection({ ids, url }) {
  const Tile = url ? 'a' : 'div';
  const link = url ? { href: url, target: '_blank', rel: 'noopener noreferrer' } : {};
  return (
    <section className="section insta">
      <div className="wrap">
        <div className="row-between" data-reveal>
          <div>
            <h2 className="section-title"><span className="insta-mark" aria-hidden="true"><Icon name="camera" size={22} /></span> Wedding moments on Instagram</h2>
            <p className="section-sub" style={{ marginBottom: 0 }}>Photos and wedding moments from our Instagram page.</p>
          </div>
          {url && <a className="btn btn-primary" {...link}><Icon name="camera" size={18} /> Follow us on Instagram</a>}
        </div>
        <div className={`insta-grid${ids.length > 3 ? ' many' : ''}`}>
          {ids.map((id, i) => (
            <Tile key={id} className="insta-tile" data-reveal="zoom" style={{ transitionDelay: `${(i % 3) * 0.1}s` }} {...link}
              aria-label={url ? `Open our Instagram page, photo ${i + 1}` : undefined}>
              <img src={siteImageUrl(id)} alt={url ? '' : `Wedding photo ${i + 1}`} loading="lazy" />
              <span className="insta-over" aria-hidden="true"><Icon name="camera" size={26} /><span>{url ? 'View on Instagram' : 'Instagram'}</span></span>
            </Tile>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- the page ---------- */

export default function Home() {
  const { user, masters, site } = useApp();
  const [data, setData] = useState(null);
  useEffect(() => { api('/home').then(setData).catch(() => setData(EMPTY)); }, [user?.id]);
  const revealRef = useReveal(`${!!data}-${!!masters}-${!!user}`);
  const d = data || EMPTY;
  const faces = d.featured.filter((p) => p.photo).slice(0, 3);

  return (
    <div ref={revealRef} className="home">
      <section className="hero2">
        <div className="wrap hero2-grid">
          <div>
            <span className="tagpill"><Icon name="spark" size={16} /> Built for self-managed profiles &amp; modern Indian youth</span>
            <h1>Meet someone who matches your vibe — and wins over your family.</h1>
            <p className="lead">Skip the awkward biodata PDFs. Filter by lifestyle, ambition and values first, then bring both families together when it feels right.</p>
            <QuickFinder cities={d.cities || []} user={user} />
            <div className="hero2-proof">
              {faces.length > 0 && <span className="stack-av" aria-hidden="true">{faces.map((p) => <img key={p.id} src={photoUrl(p.photo)} alt="" />)}</span>}
              <span><strong>Every profile is checked</strong> by our team before it goes live</span>
            </div>
          </div>
          <HeroPhoto ids={d.images.hero || []} />
        </div>
      </section>

      {d.featured.length > 0 && <FeaturedMatches featured={d.featured} user={user} />}

      <section className="section">
        <div className="wrap">
          <h2 className="section-title" data-reveal>Designed for your pace, backed by real trust</h2>
          <p className="section-sub" data-reveal>Every profile is checked before going live, and you decide when to share photos, phone numbers or involve parents.</p>
          <div className="trust">
            {TRUST.map(([icon, title, text], i) => (
              <div className="trust-card" key={title} data-reveal style={{ transitionDelay: `${i * 0.1}s` }}>
                <span className="trust-icon" aria-hidden="true"><Icon name={icon} size={24} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {d.stories.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="row-between" data-reveal style={{ alignItems: 'flex-end' }}>
              <div>
                <h2 className="section-title">Real matches, modern beginnings</h2>
                <p className="section-sub">
                  {d.stories.some((x) => x.is_sample)
                    ? 'Couples who met on their own terms and brought both families together. Stories marked Sample are placeholders, replaced with real ones before launch.'
                    : 'Couples who met on their own terms and brought both families together.'}
                </p>
              </div>
              <Link to="/stories" className="link-btn" style={{ marginBottom: 34 }}>Read all stories</Link>
            </div>
            <div className={`story-cards story-cards-${Math.min(d.stories.length, 3)}`}>
              {d.stories.map((x, i) => <StoryCard key={x.id} s={x} side={d.stories.length === 1 ? '' : i % 2 ? 'right' : 'left'} />)}
            </div>
          </div>
        </section>
      )}

      {d.testimonials.length > 0 && (
        <section className="section section-blush">
          <div className="wrap">
            <h2 className="section-title" data-reveal>What families say</h2>
            <p className="section-sub" data-reveal>
              {d.testimonials.some((t) => t.is_sample)
                ? 'Words from parents, brides and grooms. Entries marked Sample are placeholders, replaced with real feedback before launch.'
                : 'Words from parents, brides and grooms who used the site.'}
            </p>
            <div className="voices3">
              {d.testimonials.slice(0, 3).map((t, i) => (
                <figure className="voice-card" key={t.id} data-reveal style={{ transitionDelay: `${i * 0.1}s` }}>
                  <span className="voice-quote" aria-hidden="true">“</span>
                  <blockquote>{t.text}</blockquote>
                  <figcaption>
                    <span className="voice-avatar" aria-hidden="true">{t.name.trim().charAt(0).toUpperCase()}</span>
                    <span className="voice-who"><strong>{t.name}</strong>{t.place && <span className="muted small">{t.place}</span>}</span>
                    {t.is_sample && <span className="badge badge-sample" title={SAMPLE_TIP}>Sample</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {data && <JoinSection site={site} plans={d.plans} masters={masters} user={user} />}

      {(d.images.insta || []).length > 0 && <InstaSection ids={d.images.insta} url={site.instagram_url} />}

      {!user && (
        <div className="mobile-cta">
          <Link to="/search" className="btn btn-ghost">Discover</Link>
          <Link to="/register" className="btn btn-primary">Start free profile</Link>
        </div>
      )}
      <ScrollExtras lifted={!user} />
    </div>
  );
}
