// Information pages: about, contact, help, safety, privacy, terms, success stories, not found.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, siteImageUrl } from '../api';
import { useApp } from '../app';
import { Empty, Field, Icon, Loading } from '../components';
import { formatDate } from '../format';

export function About() {
  const { site } = useApp();
  return (
    <div className="wrap section prose">
      <h1 className="page-title">About {site.site_name}</h1>
      <p style={{ marginTop: 12 }}>{site.site_name} helps brides, grooms and their families find the right match. A profile can be created by the person getting married or by a parent, brother or sister on their behalf.</p>
      <h2>What we do</h2>
      <ul>
        <li>Every new profile is checked by our team before it appears in search.</li>
        <li>You can search by religion, community, mother tongue, city, education, profession, income and more.</li>
        <li>You control who sees your photos and your phone number.</li>
        <li>Registration and search are free. Paid plans add unlimited profiles, contact details and chat.</li>
      </ul>
      <h2>How to start</h2>
      <p><Link to="/register">Register free</Link>, complete the profile, add a photo and set your partner preferences. Then <Link to="/search">search profiles</Link> and send interests.</p>
    </div>
  );
}

export function Contact() {
  const { site, toast } = useApp();
  const [f, setF] = useState({ name: '', mobile: '', email: '', message: '' });
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setError('');
    try { await api('/enquiries', { method: 'POST', body: f }); setSent(true); toast('Message sent'); } catch (err) { setError(err.message); }
  };
  return (
    <div className="wrap section">
      <h1 className="page-title">Contact us</h1>
      <p className="section-sub" style={{ marginTop: 6 }}>Questions about your profile, membership or a payment? Write to us and our team will get back to you.</p>
      <div className="two-col">
        {sent ? (
          <div className="card"><div className="form-good">Thank you. We have your message and will reply on the number or email you gave.</div></div>
        ) : (
          <form className="card stack" onSubmit={submit}>
            {error && <div className="form-error" role="alert">{error}</div>}
            <Field label="Your name"><input type="text" value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
            <div className="form-grid">
              <Field label="Mobile number"><input type="tel" value={f.mobile} maxLength={14} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></Field>
              <Field label="Email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            </div>
            <Field label="Message"><textarea value={f.message} maxLength={2000} onChange={(e) => setF({ ...f, message: e.target.value })} required /></Field>
            <div><button type="submit" className="btn btn-primary">Send message</button></div>
          </form>
        )}
        <div className="card stack">
          <h2>Reach us directly</h2>
          {site.support_phone && <span><Icon name="phone" size={16} /> {site.support_phone}</span>}
          {site.support_email && <span><Icon name="mail" size={16} /> {site.support_email}</span>}
          <span className="muted">Members: mention your profile ID so we can find your account quickly.</span>
          <Link to="/help">Read help and FAQ</Link>
        </div>
      </div>
    </div>
  );
}

export function Help() {
  const { site } = useApp();
  const qa = [
    ['Is registration free?', 'Yes. Creating a profile, adding photos, searching with every filter and sending interests are free.'],
    ['Who can create a profile?', 'The bride or groom, or a parent, brother, sister, relative or friend on their behalf. A bride must be at least 18 and a groom at least 21.'],
    ['Why is my profile not showing in search?', 'Our team checks every new profile first. You will get a notification when it is approved. If it needs changes, you will see the reason on your dashboard.'],
    ['How many profiles can I open for free?', `A free member can open ${site.free_profile_views} full profiles. Profiles you have already opened stay available. Paid plans remove this limit.`],
    ['How do I contact a match?', 'Open the profile and send an interest. When it is accepted, paid members can chat on the site and see the mobile number and email.'],
    ['Who can see my phone number?', 'Nobody by default, except paid members as per your privacy setting. In Settings you can limit it to members whose interest you accepted, or hide it completely.'],
    ['How do I hide or delete my profile?', 'Go to Settings in your dashboard. You can hide the profile from search for some time, or delete it for good.'],
    ['How do I report a fake profile?', 'Open the profile and use Report this profile at the bottom. Our team reviews every report. You can also block a member so they cannot contact you.'],
    ['I forgot my password. What do I do?', 'Contact support with your registered mobile number. After verifying you, we will give you a temporary password.'],
  ];
  return (
    <div className="wrap section">
      <h1 className="page-title">Help and FAQ</h1>
      <div className="faq" style={{ maxWidth: 780, marginTop: 14 }}>
        {qa.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </div>
      <p style={{ marginTop: 24 }}>Still stuck? <Link to="/contact">Contact us</Link>.</p>
    </div>
  );
}

export function Safety() {
  return (
    <div className="wrap section prose">
      <h1 className="page-title">Safety tips</h1>
      <p style={{ marginTop: 12 }}>Most members are sincere families looking for a match. A few simple habits keep you safe from the rare person who is not.</p>
      <h2>Never send money</h2>
      <p>Do not send money, gifts, recharge or bank details to someone you met here, whatever the reason: a medical emergency, a customs fee, a visa, a business problem. Report the profile to us at once.</p>
      <h2>Verify before you trust</h2>
      <ul>
        <li>Involve your family early. Let elders speak to the other family.</li>
        <li>Check education, job and family details on your own. Ask for the office address or a video call.</li>
        <li>Be careful if someone avoids meeting, avoids video calls, or pushes for a quick decision.</li>
      </ul>
      <h2>Meet safely</h2>
      <ul>
        <li>Meet in a public place the first few times, and tell your family where you are.</li>
        <li>Do not share your home address until both families have met.</li>
      </ul>
      <h2>Protect your privacy</h2>
      <ul>
        <li>Use the privacy settings to choose who sees your photos and phone number.</li>
        <li>Do not share OTPs, passwords or ID documents in chat.</li>
        <li>Block and report anyone who is rude or makes you uncomfortable.</li>
      </ul>
    </div>
  );
}

export function Privacy() {
  const { site } = useApp();
  return (
    <div className="wrap section prose">
      <h1 className="page-title">Privacy policy</h1>
      <p className="muted" style={{ marginTop: 8 }}>This is a starting draft. Have it reviewed by a legal adviser before launch.</p>
      <h2>What we collect</h2>
      <p>The details you enter while registering and editing your profile: name, gender, date of birth, mobile number, email, religion, community, education, work, family details, photos and partner preferences. We also record activity on the site such as profiles viewed, interests and messages, and payment records for paid plans.</p>
      <h2>How we use it</h2>
      <ul>
        <li>To show your profile to other members looking for a match, as per your privacy settings.</li>
        <li>To suggest matches, send notifications and provide support.</li>
        <li>To check profiles, prevent misuse and act on reports.</li>
      </ul>
      <h2>What other members can see</h2>
      <p>Profile details are visible to members. Your mobile number and email are shown only as per your contact setting. You choose who can see your photos.</p>
      <h2>Payments</h2>
      <p>Online payments are handled by our payment partner. We do not store card, UPI or bank details. We keep a record of the plan, amount and reference number.</p>
      <h2>Your choices</h2>
      <p>You can edit your details, hide your profile or delete it at any time from your dashboard. Deleting removes your profile, photos, interests and messages. Payment records are kept as required by law.</p>
      <h2>Contact</h2>
      <p>For privacy questions write to {site.support_email || 'our support team'}.</p>
    </div>
  );
}

export function Terms() {
  const { site } = useApp();
  return (
    <div className="wrap section prose">
      <h1 className="page-title">Terms of use</h1>
      <p className="muted" style={{ marginTop: 8 }}>This is a starting draft. Have it reviewed by a legal adviser before launch.</p>
      <h2>Who can use {site.site_name}</h2>
      <ul>
        <li>The person in the profile must be legally eligible to marry in India: at least 18 years for a bride and 21 years for a groom, and not currently married unless the profile says so truthfully.</li>
        <li>A profile may be created by the person or by family on their behalf, with their knowledge.</li>
        <li>The site is for matrimony only, not for dating or commercial use.</li>
      </ul>
      <h2>Your responsibilities</h2>
      <ul>
        <li>Give true and current information, and use your own photos.</li>
        <li>Treat other members with respect. Do not ask anyone for money.</li>
        <li>Do your own checks before taking a decision. We verify profiles as best we can but do not guarantee the details given by members.</li>
      </ul>
      <h2>Membership and payments</h2>
      <p>Paid plans give the features listed on the Membership page for the stated period. Plans are not transferable. Refund requests are handled by support as per the refund policy in force at the time of purchase.</p>
      <h2>Removal of profiles</h2>
      <p>We may reject, hide or block a profile that is false, abusive or against these terms. Members can report such profiles.</p>
      <h2>Changes</h2>
      <p>We may update these terms. Continued use of the site means you accept the updated terms.</p>
    </div>
  );
}

export function Stories() {
  const { user, toast } = useApp();
  const [items, setItems] = useState(null);
  const [f, setF] = useState({ bride_name: '', groom_name: '', wedding_date: '', city: '', story: '' });
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  useEffect(() => { api('/stories').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  const submit = async (e) => {
    e.preventDefault(); setError('');
    try { await api('/stories', { method: 'POST', body: f }); setSent(true); toast('Story sent for review'); } catch (err) { setError(err.message); }
  };
  return (
    <div className="wrap section">
      <h1 className="page-title">Success stories</h1>
      <p className="section-sub" style={{ marginTop: 6 }}>Couples who found each other here, in their own words.</p>
      {!items && <Loading />}
      {items && items.length === 0 && (
        <Empty title="The first story could be yours"><span>Found your match here? Share your story below and we will publish it after a quick review.</span></Empty>
      )}
      {items && items.length > 0 && (
        <>
          {items.some((s) => s.is_sample) && (
            <p className="muted small">Stories marked Sample are placeholders that show how the page looks. They are replaced with real ones before launch.</p>
          )}
          <div className="story-cards story-cards-3">
            {items.map((s) => (
              <article key={s.id} className="story-card">
                <div className="story-photo">
                  {s.photo
                    ? <img src={siteImageUrl(s.photo)} alt={s.is_sample ? 'Sample wedding photo' : `${s.bride_name} and ${s.groom_name}`} loading="lazy" />
                    : <div className="story-nophoto" aria-hidden="true"><Icon name="heart" size={46} /></div>}
                  {s.is_sample && <span className="badge badge-sample story-tag" title="Placeholder added to show how the site looks. Not a real customer.">Sample</span>}
                </div>
                <div className="toran" aria-hidden="true" />
                <div className="story-body">
                  <h3>{s.bride_name} and {s.groom_name}</h3>
                  <div className="muted small">{[s.city, s.wedding_date ? `Married ${formatDate(s.wedding_date)}` : null].filter(Boolean).join(', ')}</div>
                  <p>{s.story}</p>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <div style={{ maxWidth: 720, marginTop: 40 }}>
        <h2 className="section-title" style={{ fontSize: 24 }}>Share your story</h2>
        {!user && <p>Married through the site? <Link to="/login" state={{ from: '/stories' }}>Log in</Link> to share your story.</p>}
        {user && sent && <div className="form-good">Thank you. Your story is with our team and will appear here once approved.</div>}
        {user && !sent && (
          <form className="card stack" onSubmit={submit} style={{ marginTop: 12 }}>
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="form-grid">
              <Field label="Bride's name"><input type="text" value={f.bride_name} maxLength={60} onChange={(e) => setF({ ...f, bride_name: e.target.value })} required /></Field>
              <Field label="Groom's name"><input type="text" value={f.groom_name} maxLength={60} onChange={(e) => setF({ ...f, groom_name: e.target.value })} required /></Field>
              <Field label="Wedding date" hint="Optional"><input type="date" value={f.wedding_date} onChange={(e) => setF({ ...f, wedding_date: e.target.value })} /></Field>
              <Field label="City" hint="Optional"><input type="text" value={f.city} maxLength={40} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
              <Field label="Your story" hint="How you found each other and how the families met." wide>
                <textarea value={f.story} maxLength={1500} onChange={(e) => setF({ ...f, story: e.target.value })} required />
              </Field>
            </div>
            <div><button type="submit" className="btn btn-primary">Send story for review</button></div>
          </form>
        )}
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="wrap section">
      <Empty title="This page does not exist"><span>The link may be old or mistyped.</span><Link to="/" className="btn btn-primary">Go to home page</Link></Empty>
    </div>
  );
}
