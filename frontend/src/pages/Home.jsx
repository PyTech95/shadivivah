import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, siteImageUrl, toQuery } from '../api';
import { useApp } from '../app';
import { Field, Icon, ProfileTile, Segmented, Select } from '../components';
import { formatDate } from '../format';

const AGES = Array.from({ length: 43 }, (_, i) => 18 + i);

/* ---------- home page decor: all original SVG/CSS, no photos ---------- */

const TORAN = [4, 6, 3, 5, 4, 6, 3, 5, 4, 6, 3, 5, 4, 6, 3, 5, 4, 6, 3, 5, 4, 6];

function HangingToran() {
  return (
    <div className="toran-hang" aria-hidden="true">
      {TORAN.map((n, i) => (
        <span className="toran-string" key={i} style={{ animationDelay: `${-(i % 7) * 0.8}s` }}>
          {Array.from({ length: n }, (_, j) => <i key={j} className={j % 2 ? 'alt' : ''} />)}
          <b />
        </span>
      ))}
    </div>
  );
}

function Petals({ count = 16 }) {
  return (
    <div className="petals" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={['', 'p2', 'p3'][i % 3]}
          style={{
            left: `${(i * 6.3 + 2) % 100}%`, animationDuration: `${10 + (i % 5) * 2.4}s`, animationDelay: `${-(i * 1.9)}s`,
            '--s': 0.7 + (i % 4) * 0.18, '--dx': `${(i % 2 ? -1 : 1) * (30 + (i % 3) * 25)}px`,
          }} />
      ))}
    </div>
  );
}

function Rangoli() {
  const ring = (n, r, rx, ry, fill, opacity) => Array.from({ length: n }, (_, i) => (
    <ellipse key={`${r}-${i}`} cx="0" cy={-r} rx={rx} ry={ry} fill={fill} opacity={opacity} transform={`rotate(${(360 / n) * i})`} />
  ));
  return (
    <svg className="rangoli" viewBox="-200 -200 400 400" aria-hidden="true">
      <circle r="196" fill="none" stroke="#F2A900" strokeWidth="2.5" strokeDasharray="1 11" strokeLinecap="round" />
      {ring(24, 168, 9, 22, '#F2A900', 0.9)}
      {ring(16, 126, 14, 30, '#FFFFFF', 0.4)}
      {ring(12, 82, 16, 34, '#F2A900', 0.75)}
      {ring(8, 40, 14, 26, '#FFFFFF', 0.55)}
      <circle r="14" fill="#F2A900" />
    </svg>
  );
}

// Real photos uploaded from Admin > Settings. Cross-fades with a slow zoom; dots let the visitor switch.
function HeroSlides({ ids }) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (ids.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setCurrent((x) => (x + 1) % ids.length), 6000);
    return () => clearInterval(t);
  }, [ids.length]);
  const shown = current % ids.length;
  return (
    <>
      <div className="hero-slides" aria-hidden="true">
        {ids.map((id, n) => <img key={id} src={siteImageUrl(id)} alt="" className={n === shown ? 'on' : ''} />)}
        <div className="hero-shade" />
      </div>
      {ids.length > 1 && (
        <div className="hero-dots">
          {ids.map((id, n) => (
            <button type="button" key={id} className={n === shown ? 'on' : ''} aria-label={`Show photo ${n + 1} of ${ids.length}`}
              aria-pressed={n === shown} onClick={() => setCurrent(n)} />
          ))}
        </div>
      )}
    </>
  );
}

function Diya() {
  return (
    <svg className="diya" viewBox="0 0 60 56" aria-hidden="true">
      <g className="flame">
        <path d="M30 31C21 23 28 14 30 5c2 9 9 18 0 26z" fill="#F2A900" />
        <path d="M30 30c-4-4-1-9 0-13 1 4 4 9 0 13z" fill="#FFF4D6" />
      </g>
      <path d="M7 32c2 19 44 19 46 0z" fill="#C2571A" />
      <ellipse cx="30" cy="32" rx="23" ry="5" fill="#E8730C" />
    </svg>
  );
}

function garland(cx, top, width, drop) {
  const x0 = cx - width / 2;
  const x1 = cx + width / 2;
  const yb = top + drop * 1.33;
  const point = (t) => {
    const u = 1 - t;
    return [u * u * u * x0 + 3 * u * u * t * x0 + 3 * u * t * t * x1 + t * t * t * x1, u * u * u * top + 3 * u * u * t * yb + 3 * u * t * t * yb + t * t * t * top];
  };
  return (
    <g>
      <path d={`M${x0} ${top}C${x0} ${yb} ${x1} ${yb} ${x1} ${top}`} fill="none" stroke="#F2A900" strokeWidth="6.5" strokeLinecap="round" />
      {Array.from({ length: 9 }, (_, i) => {
        const [x, y] = point((i + 0.5) / 9);
        return <circle key={i} cx={x} cy={y} r="1.9" fill={i % 2 ? '#FFFFFF' : '#E8730C'} />;
      })}
    </g>
  );
}

function hangString(x, n, key) {
  return (
    <g className="sway-svg" key={key} style={{ animationDelay: `${-key * 0.9}s` }}>
      <line x1={x} y1="104" x2={x} y2={104 + n * 11} stroke="#A86F00" strokeWidth="1" />
      {Array.from({ length: n }, (_, j) => <circle key={j} cx={x} cy={112 + j * 11} r="5" fill={j % 2 ? '#E8730C' : '#F2A900'} />)}
    </g>
  );
}

// Bride and groom under a mandap, with swaying flower strings, a flickering havan flame and rising hearts.
function MandapScene() {
  const scallops = Array.from({ length: 22 }, (_, i) => 52 + i * 16);
  const sparkles = [[26, 150], [414, 164], [18, 62], [424, 72], [112, 24], [330, 22], [220, 136]];
  return (
    <svg className="mandap" viewBox="0 0 440 380" role="img" aria-label="Illustration of a bride and groom under a wedding mandap">
      <ellipse cx="220" cy="346" rx="204" ry="22" fill="#F6DCE5" />
      {sparkles.map(([x, y], i) => <circle key={i} className="twinkle" cx={x} cy={y} r="3" fill="#F2A900" style={{ animationDelay: `${-i * 0.45}s` }} />)}

      {/* mandap */}
      <rect x="52" y="100" width="18" height="242" rx="6" fill="#F2A900" />
      <rect x="370" y="100" width="18" height="242" rx="6" fill="#F2A900" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <g key={i}><circle cx="61" cy={128 + i * 32} r="5" fill="#E8730C" /><circle cx="379" cy={128 + i * 32} r="5" fill="#E8730C" /></g>
      ))}
      <rect x="42" y="336" width="38" height="14" rx="4" fill="#A86F00" />
      <rect x="360" y="336" width="38" height="14" rx="4" fill="#A86F00" />
      <path d="M36 100C90 26 350 26 404 100z" fill="#B0134F" />
      <path d="M74 94C118 48 322 48 366 94" fill="none" stroke="#FFFFFF" strokeOpacity=".28" strokeWidth="3" strokeLinecap="round" />
      {scallops.map((x, i) => <circle key={x} cx={x} cy="101" r="8" fill={i % 2 ? '#E8730C' : '#F2A900'} />)}
      <circle cx="220" cy="40" r="11" fill="#F2A900" /><rect x="216" y="22" width="8" height="10" rx="2" fill="#F2A900" /><circle cx="220" cy="19" r="4.5" fill="#E8730C" />
      {[[96, 6], [124, 4], [220, 3], [316, 4], [344, 6]].map(([x, n], i) => hangString(x, n, i))}

      {/* bride */}
      <path d="M139 194c-5-42 57-42 52 0l12 110h-76z" fill="#D4447C" />
      <path d="M118 346q6-90 47-96 41 6 47 96z" fill="#B0134F" />
      <path d="M124 320q41 12 82 0" fill="none" stroke="#F2A900" strokeWidth="3" />
      <path d="M121 334q44 13 88 0" fill="none" stroke="#F2A900" strokeWidth="3" />
      <rect x="147" y="204" width="36" height="54" rx="13" fill="#7E0C39" />
      <circle cx="165" cy="186" r="20" fill="#E8B796" />
      <path d="M144 184c0-30 42-30 42 0-8-12-34-12-42 0z" fill="#D4447C" />
      <circle cx="165" cy="170" r="3" fill="#F2A900" /><circle cx="165" cy="180" r="1.8" fill="#B0134F" />
      {garland(165, 208, 34, 44)}

      {/* groom */}
      <path d="M250 346l5-130q20-16 40 0l5 130z" fill="#FBE6B0" />
      <path d="M257 214l10-4 30 92-10 4z" fill="#B0134F" />
      <circle cx="275" cy="186" r="20" fill="#E8B796" />
      <path d="M253 184c-4-34 48-34 44 0-12-11-32-11-44 0z" fill="#F2A900" />
      <path d="M296 178q11 16 5 36" fill="none" stroke="#F2A900" strokeWidth="6" strokeLinecap="round" />
      <circle cx="275" cy="160" r="4" fill="#B0134F" />
      {garland(275, 208, 36, 46)}

      {/* havan */}
      <g className="flame"><path d="M220 320c-13-15-2-23 0-40 3 17 13 25 0 40z" fill="#F2A900" /><path d="M220 319c-6-8-1-13 0-21 1 8 6 13 0 21z" fill="#E8730C" /></g>
      <rect x="200" y="318" width="40" height="18" rx="4" fill="#8A4B14" />
      {[[208, 0], [222, 1.5], [234, 3]].map(([x, d]) => (
        <path key={x} className="float-heart" style={{ animationDelay: `${d}s` }} transform={`translate(${x} 246)`}
          d="M0-3c-5-8-15 0 0 11 15-11 5-19 0-11z" fill="#B0134F" />
      ))}
    </svg>
  );
}

/* ---------- moving ceremony band, scroll helpers ---------- */

const CEREMONIES = ['रोका', 'सगाई', 'हल्दी', 'मेहंदी', 'संगीत', 'बारात', 'वरमाला', 'फेरे', 'विदाई'];

// The wedding ceremonies in order, drifting past under the banner. Decorative, so hidden from screen readers.
function CeremonyTicker() {
  const row = (key) => (
    <div className="ticker-row" key={key}>
      {[...CEREMONIES, ...CEREMONIES].map((c, i) => <span key={i}>{c}<i /></span>)}
    </div>
  );
  return <div className="ticker" aria-hidden="true"><div className="ticker-track">{row('a')}{row('b')}</div></div>;
}

// A thin progress line under the header and a back-to-top button once the visitor has scrolled a while.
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

/* ---------- success stories, testimonials ---------- */

const SAMPLE_TIP = 'Placeholder added to show how the site looks. Not a real customer.';

function StoryCard({ s, side }) {
  return (
    <div className="story-slot" data-reveal={side}>
    <article className="story-card">
      <div className="story-photo">
        {s.photo
          ? <img src={siteImageUrl(s.photo)} alt={s.is_sample ? 'Sample wedding photo' : `${s.bride_name} and ${s.groom_name}`} loading="lazy" />
          : <div className="story-nophoto" aria-hidden="true"><Icon name="heart" size={46} /></div>}
        {s.is_sample && <span className="badge badge-sample story-tag" title={SAMPLE_TIP}>Sample</span>}
      </div>
      <div className="toran" aria-hidden="true" />
      <div className="story-body">
        <h3>{s.bride_name} and {s.groom_name}</h3>
        <div className="muted small">{[s.city, s.wedding_date ? `Married ${formatDate(s.wedding_date)}` : null].filter(Boolean).join(', ')}</div>
        <p>{s.story.length > 240 ? `${s.story.slice(0, 240)}…` : s.story}</p>
      </div>
    </article>
    </div>
  );
}

// One testimonial at a time. Changes by itself every few seconds; stops while the visitor points at it or tabs into it.
function Testimonials({ items }) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = items.length;
  useEffect(() => {
    if (n < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setAt((x) => (x + 1) % n), 6500);
    return () => clearInterval(t);
  }, [n, paused]);
  const shown = at % n;
  const go = (d) => setAt((x) => (x + d + n) % n);
  return (
    <section className="section voices" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <Rangoli />
      <div className="wrap voices-grid">
        <div data-reveal="left">
          <h2 className="section-title">What families say</h2>
          <p className="section-sub">
            {items.some((t) => t.is_sample)
              ? 'Words from parents, brides and grooms. Entries marked Sample are placeholders and are replaced with real feedback before launch.'
              : 'Words from parents, brides and grooms who used the site.'}
          </p>
          {n > 1 && (
            <div className="voice-nav">
              <button type="button" aria-label="Previous testimonial" onClick={() => go(-1)}><Icon name="left" /></button>
              <span>{shown + 1} of {n}</span>
              <button type="button" aria-label="Next testimonial" onClick={() => go(1)}><Icon name="right" /></button>
            </div>
          )}
        </div>
        <div className="voice-stage" data-reveal="right">
          {items.map((t, i) => (
            <figure key={t.id} className={`voice${i === shown ? ' on' : ''}`} aria-hidden={i !== shown}>
              <span className="voice-mark" aria-hidden="true">“</span>
              <blockquote>{t.text}</blockquote>
              <figcaption>
                <span className="voice-avatar" aria-hidden="true">{t.name.trim().charAt(0).toUpperCase()}</span>
                <span className="voice-who"><strong>{t.name}</strong>{t.place && <span className="muted small">{t.place}</span>}</span>
                {t.is_sample && <span className="badge badge-sample" title={SAMPLE_TIP}>Sample</span>}
              </figcaption>
            </figure>
          ))}
          {n > 1 && (
            <div className="voice-dots">
              {items.map((t, i) => (
                <button type="button" key={t.id} className={i === shown ? 'on' : ''} aria-label={`Show testimonial ${i + 1} of ${n}`}
                  aria-pressed={i === shown} onClick={() => setAt(i)} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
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
      <h3>Register free</h3>
      <p className="quick-sub">Start here and finish in about three minutes.</p>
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
      <button type="submit" className="btn btn-accent btn-block">Continue registration <Icon name="right" size={18} /></button>
      <span className="quick-note"><Icon name="lock" size={14} /> Your number stays hidden until you choose to share it.</span>
    </form>
  );
}

function JoinSection({ site, plans, masters, user }) {
  const rows = benefitRows(site, plans);
  const m = user?.membership;
  return (
    <section className="section join" id="membership">
      <Petals />
      <div className="wrap join-grid">
        <div data-reveal="left">
          <div className="join-head">
            <span className="diyas"><Diya /><Diya /></span>
            <h2 className="section-title">Free and paid membership</h2>
          </div>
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
          <Link to="/plans" className="btn btn-onbrand" style={{ marginTop: 18 }}>See plans and prices</Link>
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
              <Link to={user.role === 'admin' ? '/admin/plans' : '/plans'} className="btn btn-accent btn-block">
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
            <h2 className="section-title insta-title"><span className="insta-mark" aria-hidden="true"><Icon name="camera" size={22} /></span> Wedding moments on Instagram</h2>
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

const FEATURES = [
  {
    title: 'Checked profiles', text: 'Our team reviews every profile before it goes live.',
    art: <><path d="M28 6l18 7v14c0 11-8 19-18 23-10-4-18-12-18-23V13z" /><path className="a-draw" d="M19 28l6 6 12-13" /></>,
  },
  {
    title: 'Filters that matter', text: 'Community, city, education, income, manglik and more.',
    art: <><path d="M8 14h26M8 24h20M8 34h26" opacity=".45" /><g className="a-scan"><circle cx="34" cy="27" r="10" /><path d="M41 34l8 8" /></g></>,
  },
  {
    title: 'Your privacy, your rules', text: 'Choose who sees your photos and your phone number.',
    art: <><path className="a-bob" d="M19 25v-7a9 9 0 0 1 18 0v7" /><rect x="13" y="25" width="30" height="23" rx="5" /><circle cx="28" cy="36" r="2.6" fill="currentColor" stroke="none" /></>,
  },
  {
    title: 'Made for families', text: 'Parents, brothers and sisters can create and manage a profile.',
    art: <><path d="M9 27l19-17 19 17M14 24v22h28V24" /><path className="a-beat" d="M28 42c-8-6-7-14 0-10 7-4 8 4 0 10z" fill="currentColor" stroke="none" /></>,
  },
];

// Fades sections in as they scroll into view. Content stays visible if the browser has no IntersectionObserver.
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

export default function Home() {
  const { masters, site, user } = useApp();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ gender: 'female', age_min: 22, age_max: 30, religion: '', mother_tongue: '' });
  const [tab, setTab] = useState('religion');
  const revealRef = useReveal(`${!!data}-${!!masters}-${!!user}`);
  const heroPhotos = data?.images?.hero || [];
  const instaPhotos = data?.images?.insta || [];
  const stories = data?.stories || [];
  const voices = data?.testimonials || [];

  useEffect(() => { api('/home').then(setData).catch(() => setData({ featured: [], stories: [], plans: [], testimonials: [], images: { hero: [], journey: null, insta: [] } })); }, [user?.id]);
  useEffect(() => {
    if (user?.gender) setForm((f) => ({ ...f, gender: user.gender === 'male' ? 'female' : 'male' }));
  }, [user?.gender]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const submit = (e) => {
    e.preventDefault();
    navigate(`/search?${toQuery({ ...form, religion: form.religion ? [form.religion] : [], mother_tongue: form.mother_tongue ? [form.mother_tongue] : [] })}`);
  };

  const browse = useMemo(() => {
    if (!masters) return {};
    return {
      religion: masters.religions.filter((r) => r !== 'Other').map((r) => ({ label: `${r} matrimony`, to: `/search?${toQuery({ religion: [r] })}` })),
      community: masters.castes.Hindu.filter((c) => c !== 'Other').map((c) => ({ label: c, to: `/search?${toQuery({ religion: ['Hindu'], caste: [c] })}` })),
      tongue: masters.mother_tongues.filter((t) => t !== 'Other').map((t) => ({ label: t, to: `/search?${toQuery({ mother_tongue: [t] })}` })),
      city: ['Patna', 'Lucknow', 'New Delhi', 'Ranchi', 'Varanasi', 'Kanpur', 'Jaipur', 'Bhopal', 'Indore', 'Gurugram', 'Noida', 'Prayagraj', 'Gaya', 'Muzaffarpur', 'Mumbai', 'Pune', 'Kolkata', 'Chandigarh']
        .map((c) => ({ label: c, to: `/search?${toQuery({ city: c })}` })),
    };
  }, [masters]);

  return (
    <div ref={revealRef} className="home">
      <section className={`hero${heroPhotos.length ? ' has-photo' : ''}`}>
        {heroPhotos.length > 0 && <HeroSlides ids={heroPhotos} />}
        <div className="toran" aria-hidden="true" />
        <HangingToran />
        <Petals />
        <div className="wrap hero-grid">
          <div>
            <h1>रिश्ता वही, जो पूरे परिवार को भाए</h1>
            <p className="hero-lede">Find a life partner your family will welcome. Search brides and grooms by religion, community, city, education and more.</p>
            <ul className="hero-points">
              <li><Icon name="shield" /> Every profile is checked by our team before it goes live</li>
              <li><Icon name="lock" /> You decide who sees your photo and phone number</li>
              <li><Icon name="heart" /> Free to register and start searching</li>
            </ul>
            <div className="hero-cta">
              {user
                ? <Link to={user.role === 'admin' ? '/admin' : '/my/matches'} className="btn btn-accent">{user.role === 'admin' ? 'Open admin panel' : 'See my matches'}</Link>
                : <Link to="/register" className="btn btn-accent">Register free</Link>}
              <a href="#how-it-works" className="btn btn-onbrand">See how it works</a>
            </div>
          </div>
          <div className="hero-card-wrap">
            {heroPhotos.length === 0 && <Rangoli />}
            <form className="search-card" onSubmit={submit}>
              <h2>Find your match</h2>
              <Segmented label="I am looking for" value={form.gender} onChange={set('gender')}
                options={[{ value: 'female', label: 'Bride' }, { value: 'male', label: 'Groom' }]} />
              <Field label="Age">
                <div className="pair">
                  <Select value={form.age_min} onChange={(v) => set('age_min')(Number(v))} options={AGES} aria-label="Age from" />
                  <span className="muted">to</span>
                  <Select value={form.age_max} onChange={(v) => set('age_max')(Number(v))} options={AGES} aria-label="Age to" />
                </div>
              </Field>
              <Field label="Religion">
                <Select value={form.religion} onChange={set('religion')} options={masters?.religions || []} placeholder="Any religion" />
              </Field>
              <Field label="Mother tongue">
                <Select value={form.mother_tongue} onChange={set('mother_tongue')} options={masters?.mother_tongues || []} placeholder="Any language" />
              </Field>
              <button type="submit" className="btn btn-primary btn-block"><Icon name="search" /> Search profiles</button>
              <Link to="/search" className="small" style={{ textAlign: 'center' }}>Use more filters: community, education, income, city</Link>
            </form>
          </div>
        </div>
      </section>

      <CeremonyTicker />

      <section className="section">
        <div className="wrap">
          <h2 className="section-title" data-reveal>Everything a family needs to search</h2>
        </div>
        <div className="wrap feats" style={{ marginTop: 22 }}>
          {FEATURES.map((f, i) => (
            <div className="feat" key={f.title} data-reveal style={{ transitionDelay: `${i * 0.1}s` }}>
              <div className="feat-art">
                <svg viewBox="0 0 56 56" width="56" height="56" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{f.art}</svg>
              </div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {data && data.featured.length > 0 && (
        <section className="section section-wash">
          <div className="wrap">
            <div className="row-between" data-reveal>
              <h2 className="section-title">Recently active profiles</h2>
              <Link to="/search" className="btn btn-ghost btn-sm">See all profiles</Link>
            </div>
            {data.featured.some((p) => p.is_sample) && (
              <p className="section-sub">Profiles marked Sample are placeholders that show how the site looks. They are removed before launch.</p>
            )}
            <div className="tiles tiles-home" style={{ marginTop: 18 }}>
              {data.featured.map((p, i) => (
                <div key={p.id} data-reveal style={{ transitionDelay: `${(i % 4) * 0.08}s` }}><ProfileTile p={p} /></div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section" id="how-it-works">
        <div className="wrap journey">
          <div>
            <h2 className="section-title" data-reveal>How it works</h2>
            <p className="section-sub" data-reveal>Four steps from registration to both families sitting together.</p>
            <div className="steps-col" data-reveal>
              <div className="step"><h3>Create a profile</h3><p>Register yourself, or your son, daughter, brother or sister. Add details, family background and photos.</p></div>
              <div className="step"><h3>Search and shortlist</h3><p>Filter by religion, community, mother tongue, city, education, profession and income. Save the profiles you like.</p></div>
              <div className="step"><h3>Send interest and talk</h3><p>Send an interest. When it is accepted, chat on the site or see contact details.</p></div>
              <div className="step"><h3>Families meet</h3><p>When both sides are comfortable, let the families speak and take it forward.</p></div>
            </div>
          </div>
          {data?.images?.journey
            ? <div className="journey-photo" data-reveal="right"><img src={siteImageUrl(data.images.journey)} alt="Wedding photo" loading="lazy" /></div>
            : <div data-reveal><MandapScene /></div>}
        </div>
      </section>

      {masters && (
        <section className="section section-wash">
          <div className="wrap" data-reveal>
            <h2 className="section-title">Browse profiles by</h2>
            <div className="tabs" role="tablist" style={{ marginTop: 14 }}>
              {[['religion', 'Religion'], ['community', 'Community'], ['tongue', 'Mother tongue'], ['city', 'City']].map(([k, label]) => (
                <button type="button" key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
              ))}
            </div>
            <div className="browse-links">
              {(browse[tab] || []).map((b) => <Link key={b.label} to={b.to}>{b.label}</Link>)}
            </div>
          </div>
        </section>
      )}

      {stories.length > 0 && (
        <section className="section">
          <div className="wrap">
            <div className="row-between" data-reveal>
              <h2 className="section-title">Success stories</h2>
              <Link to="/stories" className="btn btn-ghost btn-sm">Read all stories</Link>
            </div>
            <p className="section-sub" data-reveal>
              {stories.some((x) => x.is_sample)
                ? 'Couples and families who found each other here. Stories marked Sample are placeholders and are replaced with real ones before launch.'
                : 'Couples and families who found each other here.'}
            </p>
            <div className={`story-cards story-cards-${Math.min(stories.length, 3)}`}>
              {stories.map((x, i) => <StoryCard key={x.id} s={x} side={stories.length === 1 ? '' : i % 2 ? 'right' : 'left'} />)}
            </div>
          </div>
        </section>
      )}

      {voices.length > 0 && <Testimonials items={voices} />}

      {data && <JoinSection site={site} plans={data.plans} masters={masters} user={user} />}

      {instaPhotos.length > 0 && <InstaSection ids={instaPhotos} url={site.instagram_url} />}

      {!user && (
        <div className="mobile-cta">
          <Link to="/search" className="btn btn-ghost">Search profiles</Link>
          <Link to="/register" className="btn btn-primary">Register free</Link>
        </div>
      )}
      <ScrollExtras lifted={!user} />
    </div>
  );
}
