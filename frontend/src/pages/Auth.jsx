import { useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../app';
import { Field, Icon, Segmented, Select } from '../components';
import { heightOptions } from '../format';

export function Login() {
  const { login, user, meta, site } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const from = location.state?.from;

  if (user) return <Navigate to={from || (user.role === 'admin' ? '/admin' : '/my')} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const u = await login(identifier, password);
      navigate(from || (u.role === 'admin' ? '/admin' : '/my'), { replace: true });
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <h1 className="page-title">Log in</h1>
      <p className="muted">Welcome back. Log in to see your matches and interests.</p>
      <form className="card stack" onSubmit={submit} style={{ marginTop: 18 }}>
        {from && <div className="form-note">Log in to continue.</div>}
        {error && <div className="form-error" role="alert">{error}</div>}
        <Field label="Email or mobile number">
          <input type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required />
        </Field>
        <Field label="Password">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <button type="button" className="link-btn" onClick={() => setForgot(!forgot)}>Forgot password?</button>
        {forgot && (
          <div className="form-note">
            Contact our support team{site.support_phone ? ` on ${site.support_phone}` : ''}{site.support_email ? ` or at ${site.support_email}` : ''} with
            your registered mobile number. We will verify you and send a temporary password.
          </div>
        )}
      </form>
      {meta?.trial_logins && (
        <div className="card stack" style={{ marginTop: 16 }}>
          <strong>Trial logins</strong>
          <span className="muted small">This server is running on the temporary in-memory database, so these ready-made accounts exist.</span>
          <div className="row">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setIdentifier('demo@shadivivah.com'); setPassword('Demo@12345'); }}>Fill member login</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setIdentifier('admin@shadivivah.com'); setPassword('Admin@12345'); }}>Fill admin login</button>
          </div>
        </div>
      )}
      <p style={{ marginTop: 18 }}>New here? <Link to="/register">Register free</Link></p>
    </div>
  );
}

const STEPS = ['Account', 'Background', 'Education and work', 'Review'];

// Details typed into the short form on the home page arrive here through the router and fill the first step.
function prefillFrom(state) {
  const p = state && state.prefill;
  if (!p || typeof p !== 'object') return {};
  const out = {};
  if (typeof p.profile_for === 'string') out.profile_for = p.profile_for.slice(0, 20);
  if (p.gender === 'male' || p.gender === 'female') out.gender = p.gender;
  if (typeof p.name === 'string') out.name = p.name.slice(0, 60);
  if (typeof p.mobile === 'string') out.mobile = p.mobile.slice(0, 14);
  return out;
}

export function Register() {
  const { register, user, masters, meta, site } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    profile_for: 'Self', gender: 'female', name: '', dob: '', mobile: '', email: '', password: '',
    religion: '', caste: '', mother_tongue: '', marital_status: 'Never married', height_cm: '', state: '', city: '',
    education: '', profession: '', employed_in: '', annual_income: '', about: '', accept_terms: false,
    ...prefillFrom(location.state),
  });
  const heights = useMemo(() => heightOptions(meta), [meta]);

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/my'} replace />;
  if (!masters) return null;

  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const onInput = (k) => (e) => set(k)(e.target.value);
  const minAge = masters.min_age[f.gender];
  const maxDob = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - minAge); return d.toISOString().slice(0, 10); })();
  const who = f.profile_for === 'Self' ? 'your' : `your ${f.profile_for.toLowerCase()}'s`;

  const pickFor = (v) => {
    const g = { Son: 'male', Brother: 'male', Daughter: 'female', Sister: 'female' }[v];
    setF((x) => ({ ...x, profile_for: v, gender: g || x.gender }));
  };

  const problems = () => {
    if (step === 0) {
      if (f.name.trim().length < 2) return 'Enter the full name.';
      if (!f.dob) return 'Choose the date of birth.';
      if (f.dob > maxDob) return `${f.gender === 'female' ? 'A bride' : 'A groom'} must be at least ${minAge} years old to register.`;
      if (!/^[6-9]\d{9}$/.test(f.mobile.replace(/\D/g, '').slice(-10))) return 'Enter a valid 10-digit mobile number.';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(f.email)) return 'Enter a valid email address.';
      if (f.password.length < 8) return 'Password must be at least 8 characters.';
    }
    if (step === 1) {
      if (!f.religion) return 'Choose a religion.';
      if (!f.mother_tongue) return 'Choose a mother tongue.';
      if (!f.marital_status) return 'Choose a marital status.';
      if (!f.state) return 'Choose a state.';
    }
    return '';
  };

  const next = (e) => {
    e.preventDefault();
    const p = problems();
    if (p) { setError(p); return; }
    setError('');
    setStep(step + 1);
    window.scrollTo({ top: 0 });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!f.accept_terms) { setError('Accept the terms and privacy policy to register.'); return; }
    setError(''); setBusy(true);
    try {
      await register(f);
      navigate('/my', { replace: true });
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <div className="reg-wrap">
      <h1 className="page-title">Register free</h1>
      <p className="muted">{location.state?.prefill
        ? 'Your name and mobile number are filled in. Add the remaining details to finish.'
        : 'It takes about three minutes. You can add more details and photos afterwards.'}</p>
      <ol className="stepper">
        {STEPS.map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>{i + 1}. {s}</li>)}
      </ol>
      <form className="card stack" onSubmit={step === STEPS.length - 1 ? submit : next} noValidate>
        {error && <div className="form-error" role="alert">{error}</div>}

        {step === 0 && (
          <div className="form-grid">
            <Field label="This profile is for">
              <Select value={f.profile_for} onChange={pickFor} options={masters.profile_for} />
            </Field>
            <Field label="Looking for a match for a">
              <Segmented label="Bride or groom" value={f.gender} onChange={set('gender')}
                options={[{ value: 'female', label: 'Bride' }, { value: 'male', label: 'Groom' }]} />
            </Field>
            <Field label={f.profile_for === 'Self' ? 'Your full name' : 'Full name of the bride or groom'}>
              <input type="text" value={f.name} onChange={onInput('name')} autoComplete="name" maxLength={60} />
            </Field>
            <Field label="Date of birth" hint={`Minimum age is ${minAge} years for a ${f.gender === 'female' ? 'bride' : 'groom'}.`}>
              <input type="date" value={f.dob} max={maxDob} onChange={onInput('dob')} />
            </Field>
            <Field label="Mobile number" hint="10 digits. Shown to other members only as per your privacy settings.">
              <input type="tel" value={f.mobile} onChange={onInput('mobile')} autoComplete="tel" inputMode="numeric" maxLength={14} />
            </Field>
            <Field label="Email">
              <input type="email" value={f.email} onChange={onInput('email')} autoComplete="email" />
            </Field>
            <Field label="Create a password" hint="At least 8 characters." wide>
              <input type="password" value={f.password} onChange={onInput('password')} autoComplete="new-password" />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="form-grid">
            <Field label="Religion">
              <Select value={f.religion} onChange={(v) => setF((x) => ({ ...x, religion: v, caste: '' }))} options={masters.religions} placeholder="Choose" />
            </Field>
            <Field label="Community (caste)" hint="Optional">
              <Select value={f.caste} onChange={set('caste')} options={masters.castes[f.religion] || []} placeholder={f.religion ? 'Choose' : 'Choose religion first'} />
            </Field>
            <Field label="Mother tongue">
              <Select value={f.mother_tongue} onChange={set('mother_tongue')} options={masters.mother_tongues} placeholder="Choose" />
            </Field>
            <Field label="Marital status">
              <Select value={f.marital_status} onChange={set('marital_status')} options={masters.marital_status} />
            </Field>
            <Field label="Height" hint="Optional">
              <Select value={f.height_cm} onChange={set('height_cm')} options={heights} placeholder="Choose" />
            </Field>
            <Field label="State">
              <Select value={f.state} onChange={(v) => setF((x) => ({ ...x, state: v, city: '' }))} options={Object.keys(masters.states)} placeholder="Choose" />
            </Field>
            <Field label="City" hint="Optional" wide>
              <input type="text" value={f.city} onChange={onInput('city')} list="city-list" maxLength={40} />
              <datalist id="city-list">{(masters.states[f.state] || []).map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="form-grid">
            <Field label="Highest education" hint="Optional">
              <Select value={f.education} onChange={set('education')} options={masters.education} placeholder="Choose" />
            </Field>
            <Field label="Profession" hint="Optional">
              <Select value={f.profession} onChange={set('profession')} options={masters.professions} placeholder="Choose" />
            </Field>
            <Field label="Employed in" hint="Optional">
              <Select value={f.employed_in} onChange={set('employed_in')} options={masters.employed_in} placeholder="Choose" />
            </Field>
            <Field label="Annual income" hint="Optional">
              <Select value={f.annual_income} onChange={set('annual_income')} placeholder="Choose"
                options={masters.income_bands.map((b) => ({ value: b.code, label: b.label }))} />
            </Field>
            <Field label={`A few lines about ${who === 'your' ? 'yourself' : who.replace("'s", '')}`} hint="Optional. Education, work, nature, family and the kind of partner you are looking for." wide>
              <textarea value={f.about} maxLength={1500} onChange={onInput('about')} />
            </Field>
          </div>
        )}

        {step === 3 && (
          <>
            <dl className="dl">
              {[['Profile for', f.profile_for], ['Bride or groom', f.gender === 'female' ? 'Bride' : 'Groom'], ['Name', f.name], ['Date of birth', f.dob],
                ['Mobile', f.mobile], ['Email', f.email], ['Religion', f.religion], ['Community', f.caste || 'Not given'],
                ['Mother tongue', f.mother_tongue], ['Marital status', f.marital_status], ['Lives in', [f.city, f.state].filter(Boolean).join(', ')],
                ['Education', f.education || 'Not given'], ['Profession', f.profession || 'Not given']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            {site.require_approval && (
              <div className="form-note"><Icon name="shield" size={16} /> Our team checks every new profile. Yours appears in search once it is approved.</div>
            )}
            <label className="check">
              <input type="checkbox" checked={f.accept_terms} onChange={(e) => set('accept_terms')(e.target.checked)} />
              <span>I confirm these details are true, the person is legally eligible to marry, and I accept the <Link to="/terms" target="_blank">Terms of use</Link> and <Link to="/privacy" target="_blank">Privacy policy</Link>.</span>
            </label>
          </>
        )}

        <div className="row-between">
          {step > 0 ? <button type="button" className="btn btn-ghost" onClick={() => { setError(''); setStep(step - 1); }}>Back</button> : <span />}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {step === STEPS.length - 1 ? (busy ? 'Creating profile…' : 'Create profile') : 'Continue'}
          </button>
        </div>
      </form>
      <p style={{ marginTop: 18 }}>Already registered? <Link to="/login">Log in</Link></p>
    </div>
  );
}
