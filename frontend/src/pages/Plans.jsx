import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app';
import { Icon, Loading, Modal } from '../components';
import { daysLeft, formatDate, inr } from '../format';

// "3 Months", "12 Months": plan lengths are stored in days.
const months = (days) => Math.max(1, Math.round(days / 30.4));

function PlanCard({ plan, current, onChoose, site, busy, soft, user }) {
  const free = plan.code === 'free';
  const features = plan.features.map((f) => {
    if (!free) return f;
    if (/limited number/i.test(f)) {
      return site.launch_free_mode ? 'Open unlimited profiles during the launch offer' : `Open ${site.free_profile_views} full profiles`;
    }
    if (/interests every day/i.test(f)) {
      return site.free_daily_interests > 0 && !site.launch_free_mode ? `Send up to ${site.free_daily_interests} interests per day` : 'Send unlimited interests';
    }
    return f;
  });
  return (
    <div className={`plan${plan.recommended ? ' plan-rec' : ''}${soft ? ' plan-soft' : ''}`}>
      {plan.recommended && <span className="plan-flag">Most Popular</span>}
      <h3>{plan.name}</h3>
      <p className="plan-tag">{plan.tagline}</p>
      <div className="plan-price" key={plan.code}>
        {inr(free ? 0 : plan.price)}
        <small>{free ? 'forever' : `/ ${months(plan.duration_days)} months`}</small>
      </div>
      <ul className="ticks">
        {features.map((f) => <li key={f}><Icon name="okc" size={19} /><span>{f}</span></li>)}
      </ul>
      {current && <span className="pill pill-good">Your current plan</span>}
      {!current && onChoose && (
        <button type="button" className={`btn ${plan.recommended ? 'btn-primary' : 'btn-ghost'} btn-block`} disabled={busy}
          onClick={() => onChoose(plan)}>
          {free ? (user ? 'Continue with Free' : 'Start free profile') : `Choose ${plan.name}`}
        </button>
      )}
    </div>
  );
}

function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) { resolve(); return; }
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load the payment page. Check your internet connection and try again.'));
    document.body.appendChild(s);
  });
}

export default function Plans() {
  const { user, site, meta, setUser, toast } = useApp();
  const navigate = useNavigate();
  const [plans, setPlans] = useState(null);
  const [testPay, setTestPay] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('/plans').then((r) => setPlans(r.items)).catch(() => setPlans([])); }, []);

  const done = (r) => {
    setUser(r.user);
    setTestPay(null);
    toast(`${r.user.membership.plan_name} membership is active`);
    navigate('/my/membership');
  };

  const choose = async (plan) => {
    if (plan.code === 'free') { navigate(user ? '/my' : '/register'); return; }
    if (!user) { navigate('/login', { state: { from: '/plans' } }); return; }
    if (user.role === 'admin') { toast('Admin accounts do not need a membership.', 'err'); return; }
    setBusy(true);
    try {
      const r = await api('/membership/checkout', { method: 'POST', body: { plan_code: plan.code } });
      if (r.mode === 'test') {
        setTestPay(r);
      } else {
        await loadRazorpay();
        const rz = new window.Razorpay({
          key: r.key_id, amount: r.amount, currency: r.currency, name: r.name, description: r.description, order_id: r.order_id,
          prefill: r.prefill, theme: { color: '#7A0A3C' },
          handler: async (resp) => {
            try {
              done(await api('/membership/verify', { method: 'POST', body: { payment_id: r.payment_id, ...resp } }));
            } catch (e) { toast(e.message, 'err'); }
          },
        });
        rz.open();
      }
    } catch (e) { toast(e.message, 'err'); }
    setBusy(false);
  };

  const confirmTest = async () => {
    setBusy(true);
    try { done(await api('/membership/test-pay', { method: 'POST', body: { payment_id: testPay.payment_id } })); }
    catch (e) { toast(e.message, 'err'); }
    setBusy(false);
  };

  const m = user?.membership;

  // Paid plans are sold for several lengths. One length is shown at a time, picked with the toggle.
  const paid = useMemo(() => (plans || []).filter((p) => p.code !== 'free'), [plans]);
  const lengths = useMemo(() => [...new Set(paid.map((p) => p.duration_days))].sort((a, b) => a - b), [paid]);
  const [length, setLength] = useState(null);
  const chosen = lengths.includes(length) ? length
    : (paid.find((p) => p.recommended) || paid[Math.floor(paid.length / 2)] || {}).duration_days;
  // saving against buying the shortest length of the same plan again and again
  const saving = (p) => {
    const base = paid.filter((x) => x.name === p.name).sort((a, b) => a.duration_days - b.duration_days)[0];
    if (!base || base.code === p.code || !base.price) return 0;
    return Math.round(100 * (1 - (p.price / p.duration_days) / (base.price / base.duration_days)));
  };
  const bestSaving = (days) => Math.max(0, ...paid.filter((p) => p.duration_days === days).map(saving));
  const free = (plans || []).find((p) => p.code === 'free');
  const shown = paid.filter((p) => p.duration_days === chosen);

  return (
    <div className="wrap pricing">
      <div className="pricing-head">
        <h1>Simple plans for serious intent</h1>
        <p>
          {site.launch_free_mode
            ? 'Launch offer: every feature is free for all members right now. Paid plans start when the offer ends.'
            : 'Start free to explore lifestyle matches, then upgrade when you are ready for unlimited conversations and contact details.'}
        </p>
        {lengths.length > 1 && (
          <div className="dur" role="group" aria-label="Plan length">
            {lengths.map((d) => (
              <button type="button" key={d} className={d === chosen ? 'on' : ''} aria-pressed={d === chosen} onClick={() => setLength(d)}>
                {months(d)} Months{bestSaving(d) > 0 ? ` (Save ${bestSaving(d)}%)` : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {m?.paid && (
        <div className="banner banner-good" style={{ marginBottom: 22 }}>
          <span>You are on <strong>{m.plan_name}</strong> till {formatDate(m.expires_at)} ({daysLeft(m.expires_at)} days left). Choosing a new plan starts it from today.</span>
        </div>
      )}
      {user && !m?.paid && user.role !== 'admin' && !site.launch_free_mode && (
        <div className="banner" style={{ marginBottom: 22 }}>
          <span>You have opened <strong>{Math.min(user.views.used, user.views.limit)} of {user.views.limit}</strong> free profiles.</span>
        </div>
      )}
      {!plans && <Loading />}
      {plans && (
        <div className="plans">
          {free && <PlanCard plan={free} site={site} busy={busy} onChoose={choose} user={user} current={user && user.role !== 'admin' && !m?.paid} />}
          {shown.map((p, i) => (
            <PlanCard key={p.code} plan={p} site={site} busy={busy} onChoose={choose} user={user} soft={i === shown.length - 1 && !p.recommended}
              current={user && user.role !== 'admin' && (m?.plan_code === p.code)} />
          ))}
        </div>
      )}
      {meta?.payments?.test_mode && (
        <p className="muted small" style={{ marginTop: 18, textAlign: 'center' }}>Test mode: online payment is not connected yet, so choosing a plan activates it without any charge.</p>
      )}

      <div className="billing">
        <div className="billing-head">
          <h2><Icon name="shield" size={24} /> Transparent billing, zero hidden renewals</h2>
          <span className="muted">UPI, cards and net banking supported</span>
        </div>
        <div className="billing-qa faq">
          <div>
            <h3>Do you auto-renew?</h3>
            <p>No. A plan is a one-time payment and ends on its last day. Nothing is charged again unless you choose a plan yourself.</p>
          </div>
          <div>
            <h3>What happens when my plan ends?</h3>
            <p>Your profile, shortlist and conversations stay. You move back to the Free plan until you buy again.</p>
          </div>
          <div>
            <h3>What can I do on the Free plan?</h3>
            <p>Create a profile with photos, search with every filter, shortlist, send interests and open {site.free_profile_views} full profiles.</p>
          </div>
        </div>
      </div>

      {testPay && (
        <Modal title="Test payment" onClose={() => setTestPay(null)}>
          <p>Online payment is not connected yet. This activates <strong>{testPay.plan_name}</strong> ({inr(testPay.amount)}) on your profile without charging anything, so the full flow can be tried.</p>
          <div className="row-end">
            <button type="button" className="btn btn-ghost" onClick={() => setTestPay(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={confirmTest}>Activate {testPay.plan_name}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
