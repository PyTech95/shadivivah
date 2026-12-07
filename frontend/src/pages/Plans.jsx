import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app';
import { Icon, Loading, Modal } from '../components';
import { daysLeft, durationLabel, formatDate, inr } from '../format';

function PlanCard({ plan, current, onChoose, site, busy }) {
  const free = plan.code === 'free';
  const features = plan.features.map((f) => {
    if (!free) return f;
    if (/limited number/i.test(f)) {
      return site.launch_free_mode ? 'Open unlimited profiles during the launch offer' : `Open ${site.free_profile_views} full profiles`;
    }
    if (/interests every day/i.test(f)) {
      return site.free_daily_interests > 0 && !site.launch_free_mode ? `Send up to ${site.free_daily_interests} interests a day` : 'Send unlimited interests';
    }
    return f;
  });
  return (
    <div className={`plan${plan.recommended ? ' plan-rec' : ''}`}>
      {plan.recommended && <span className="plan-flag">Recommended</span>}
      <h3>{plan.name}</h3>
      <div className="plan-price">
        {inr(free ? 0 : plan.price)}
        {!free && <small> for {durationLabel(plan.duration_days)}</small>}
      </div>
      <ul className="ticks">
        {features.map((f) => <li key={f}><Icon name="check" size={16} /><span>{f}</span></li>)}
      </ul>
      {current
        ? <span className="pill pill-good">Your current plan</span>
        : onChoose && (
          <button type="button" className={`btn ${plan.recommended ? 'btn-primary' : 'btn-ghost'} btn-block`} disabled={busy}
            onClick={() => onChoose(plan)}>
            {free ? 'Register free' : `Choose ${plan.name}`}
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
          prefill: r.prefill, theme: { color: '#B0134F' },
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

  return (
    <div className="wrap section">
      <h1 className="page-title">Membership plans</h1>
      <p className="section-sub" style={{ marginTop: 6 }}>
        {site.launch_free_mode
          ? 'Launch offer: every feature is free for all members right now. Paid plans start when the offer ends.'
          : `Registration is free and includes ${site.free_profile_views} full profile views. Choose a paid plan to open unlimited profiles, see contact details and chat.`}
      </p>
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
          {plans.map((p) => (
            <PlanCard key={p.code} plan={p} site={site} busy={busy} onChoose={choose}
              current={user && user.role !== 'admin' && (m?.plan_code === p.code)} />
          ))}
        </div>
      )}
      {meta?.payments?.test_mode && (
        <p className="muted small" style={{ marginTop: 16 }}>Test mode: online payment is not connected yet, so choosing a plan activates it without any charge.</p>
      )}

      <div className="faq" style={{ marginTop: 44, maxWidth: 760 }}>
        <h2 className="section-title">Questions about membership</h2>
        <details><summary>What can I do on the free plan?</summary>
          <p>Create a profile with photos, search with every filter, shortlist profiles, send interests and open {site.free_profile_views} full profiles. Profiles you have already opened stay available.</p></details>
        <details><summary>What changes when I upgrade?</summary>
          <p>You can open unlimited profiles, see the mobile number and email of members (up to the number in your plan) and chat once an interest is accepted.</p></details>
        <details><summary>How do I pay?</summary>
          <p>Pay online by UPI, card or net banking. To pay offline, contact our support team and we will activate the plan on your profile.</p></details>
        <details><summary>What happens when my plan ends?</summary>
          <p>Your profile, shortlist and conversations stay. You move back to the free plan until you renew.</p></details>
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
