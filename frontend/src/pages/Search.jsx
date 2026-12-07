import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, toQuery } from '../api';
import { useApp } from '../app';
import {
  CheckList, Empty, Field, Icon, Loading, Modal, Pager, ProfileRow, Segmented, Select, Toggle, useInterest,
} from '../components';
import { cmToFeet, heightOptions, incomeLabel } from '../format';

const AGES = Array.from({ length: 53 }, (_, i) => 18 + i);
const MULTI = ['marital_status', 'religion', 'caste', 'mother_tongue', 'education', 'profession', 'state', 'diet'];
const MULTI_LABEL = {
  marital_status: 'Marital status', religion: 'Religion', caste: 'Community', mother_tongue: 'Mother tongue',
  education: 'Education', profession: 'Profession', state: 'State', diet: 'Diet',
};

function readFilters(params) {
  const f = {
    gender: params.get('gender') || '',
    age_min: params.get('age_min') || '', age_max: params.get('age_max') || '',
    height_min: params.get('height_min') || '', height_max: params.get('height_max') || '',
    manglik: params.get('manglik') || '', income_min: params.get('income_min') || '',
    city: params.get('city') || '', profile_id: params.get('profile_id') || '',
    with_photo: params.get('with_photo') === 'true', verified_only: params.get('verified_only') === 'true',
    sort: params.get('sort') || 'relevance', page: Number(params.get('page') || 1),
  };
  MULTI.forEach((k) => { f[k] = params.getAll(k); });
  return f;
}

function writeFilters(f) {
  return toQuery({
    ...f,
    with_photo: f.with_photo ? 'true' : '', verified_only: f.verified_only ? 'true' : '',
    sort: f.sort === 'relevance' ? '' : f.sort, page: f.page > 1 ? f.page : '',
  });
}

export default function Search() {
  const { masters, meta, user, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const f = useMemo(() => readFilters(params), [params]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [city, setCity] = useState(f.city);
  const [pid, setPid] = useState(f.profile_id);
  const [shortlist, setShortlist] = useState(new Set());
  const [sent, setSent] = useState(new Set());
  const [saved, setSaved] = useState([]);
  const [saving, setSaving] = useState(null);
  const sendInterest = useInterest();
  const heights = useMemo(() => heightOptions(meta), [meta]);

  const update = (patch) => {
    const next = { ...f, ...patch, page: patch.page || 1 };
    setParams(writeFilters(next), { replace: true });
  };

  // Members start with the opposite gender selected.
  useEffect(() => {
    if (user?.gender && !params.get('gender') && !params.get('profile_id')) {
      update({ gender: user.gender === 'male' ? 'female' : 'male', page: f.page });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.gender]);

  useEffect(() => { setCity(f.city); setPid(f.profile_id); }, [f.city, f.profile_id]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const q = { ...f, gender: f.gender === 'any' ? '' : f.gender, with_photo: f.with_photo ? 'true' : '', verified_only: f.verified_only ? 'true' : '' };
    api(`/search?${toQuery(q)}`)
      .then((r) => { if (alive) { setData(r); setLoading(false); } })
      .catch((e) => { if (alive) { setData({ items: [], total: 0, page: 1, pages: 1 }); setLoading(false); toast(e.message, 'err'); } });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, user?.id]);

  useEffect(() => {
    if (!user || user.role === 'admin') { setShortlist(new Set()); setSaved([]); return; }
    api('/me/shortlist').then((r) => setShortlist(new Set(r.items.map((p) => p.id)))).catch(() => {});
    api('/me/saved-searches').then((r) => setSaved(r.items)).catch(() => {});
  }, [user?.id]);

  const toggleShortlist = async (p) => {
    const has = shortlist.has(p.id);
    try {
      await api(`/shortlist/${p.id}`, { method: has ? 'DELETE' : 'POST' });
      const next = new Set(shortlist);
      if (has) next.delete(p.id); else next.add(p.id);
      setShortlist(next);
      toast(has ? 'Removed from shortlist' : 'Added to shortlist');
    } catch (e) { toast(e.message, 'err'); }
  };

  const casteOptions = useMemo(() => {
    if (!masters) return [];
    const from = f.religion.length ? f.religion : Object.keys(masters.castes);
    const out = [];
    from.forEach((r) => (masters.castes[r] || []).forEach((c) => { if (c !== 'Other' && !out.includes(c)) out.push(c); }));
    return out.sort();
  }, [masters, f.religion]);

  const chips = [];
  if (f.profile_id) chips.push({ label: `Profile ID ${f.profile_id.toUpperCase()}`, clear: { profile_id: '' } });
  if (f.gender === 'female') chips.push({ label: 'Brides', clear: { gender: 'any' } });
  if (f.gender === 'male') chips.push({ label: 'Grooms', clear: { gender: 'any' } });
  if (f.age_min || f.age_max) chips.push({ label: `Age ${f.age_min || '18'} to ${f.age_max || '70'}`, clear: { age_min: '', age_max: '' } });
  if (f.height_min || f.height_max) chips.push({ label: `Height ${f.height_min ? cmToFeet(f.height_min) : 'any'} to ${f.height_max ? cmToFeet(f.height_max) : 'any'}`, clear: { height_min: '', height_max: '' } });
  MULTI.forEach((k) => f[k].forEach((v) => chips.push({ label: v, clear: { [k]: f[k].filter((x) => x !== v) } })));
  if (f.manglik) chips.push({ label: `Manglik: ${f.manglik}`, clear: { manglik: '' } });
  if (f.income_min) chips.push({ label: `Income from ${incomeLabel(f.income_min, meta)}`, clear: { income_min: '' } });
  if (f.city) chips.push({ label: `City: ${f.city}`, clear: { city: '' } });
  if (f.with_photo) chips.push({ label: 'With photo', clear: { with_photo: false } });
  if (f.verified_only) chips.push({ label: 'Verified only', clear: { verified_only: false } });

  const clearAll = () => setParams(toQuery({ gender: f.gender }), { replace: true });

  const saveSearch = async (e) => {
    e.preventDefault();
    try {
      const r = await api('/me/saved-searches', { method: 'POST', body: { name: saving, query: writeFilters({ ...f, page: 1 }) } });
      setSaved([r, ...saved]);
      setSaving(null);
      toast('Search saved');
    } catch (err) { toast(err.message, 'err'); }
  };

  if (!masters) return <div className="wrap section"><Loading /></div>;

  return (
    <div className="wrap search-layout">
      <aside className={`filters${drawer ? ' open' : ''}`} aria-label="Search filters">
        <div className="filters-head">
          <h2>Filters</h2>
          <div className="row">
            {chips.length > 0 && <button type="button" className="link-btn" onClick={clearAll}>Clear all</button>}
            <button type="button" className="btn btn-primary btn-sm filters-close" onClick={() => setDrawer(false)}>
              Show {data ? data.total : ''} profiles
            </button>
          </div>
        </div>

        <div className="fgroup">
          <h3>Looking for</h3>
          <Segmented label="Looking for" value={f.gender || 'any'} onChange={(v) => update({ gender: v })}
            options={[{ value: 'female', label: 'Brides' }, { value: 'male', label: 'Grooms' }, { value: 'any', label: 'All' }]} />
        </div>

        <div className="fgroup">
          <h3>Age</h3>
          <div className="pair">
            <Select value={f.age_min} onChange={(v) => update({ age_min: v })} options={AGES} placeholder="From" aria-label="Age from" />
            <span className="muted">to</span>
            <Select value={f.age_max} onChange={(v) => update({ age_max: v })} options={AGES} placeholder="To" aria-label="Age to" />
          </div>
        </div>

        <div className="fgroup">
          <h3>Height</h3>
          <div className="pair">
            <Select value={f.height_min} onChange={(v) => update({ height_min: v })} options={heights} placeholder="From" aria-label="Height from" />
            <span className="muted">to</span>
            <Select value={f.height_max} onChange={(v) => update({ height_max: v })} options={heights} placeholder="To" aria-label="Height to" />
          </div>
        </div>

        <div className="fgroup"><h3>Religion</h3>
          <CheckList options={masters.religions} values={f.religion} onChange={(v) => update({ religion: v, caste: [] })} limit={5} />
        </div>
        <div className="fgroup"><h3>Community (caste)</h3>
          <CheckList options={casteOptions} values={f.caste} onChange={(v) => update({ caste: v })} limit={6} />
          {!f.religion.length && <span className="field-hint">Choose a religion to shorten this list.</span>}
        </div>
        <div className="fgroup"><h3>Mother tongue</h3>
          <CheckList options={masters.mother_tongues} values={f.mother_tongue} onChange={(v) => update({ mother_tongue: v })} limit={5} />
        </div>
        <div className="fgroup"><h3>Marital status</h3>
          <CheckList options={masters.marital_status} values={f.marital_status} onChange={(v) => update({ marital_status: v })} limit={5} />
        </div>
        <div className="fgroup"><h3>State</h3>
          <CheckList options={Object.keys(masters.states)} values={f.state} onChange={(v) => update({ state: v })} limit={5} />
          <form onSubmit={(e) => { e.preventDefault(); update({ city }); }}>
            <Field label="City">
              <input type="text" value={city} placeholder="Type a city, press Enter" onChange={(e) => setCity(e.target.value)}
                onBlur={() => { if (city !== f.city) update({ city }); }} />
            </Field>
          </form>
        </div>
        <div className="fgroup"><h3>Education</h3>
          <CheckList options={masters.education} values={f.education} onChange={(v) => update({ education: v })} limit={5} />
        </div>
        <div className="fgroup"><h3>Profession</h3>
          <CheckList options={masters.professions} values={f.profession} onChange={(v) => update({ profession: v })} limit={5} />
        </div>
        <div className="fgroup"><h3>Annual income, at least</h3>
          <Select value={f.income_min} onChange={(v) => update({ income_min: v })} placeholder="Any income"
            options={masters.income_bands.filter((b) => b.code > 0).map((b) => ({ value: b.code, label: b.label }))} />
        </div>
        <div className="fgroup"><h3>Diet</h3>
          <CheckList options={masters.diet} values={f.diet} onChange={(v) => update({ diet: v })} limit={5} />
        </div>
        <div className="fgroup"><h3>Manglik</h3>
          <Select value={f.manglik} onChange={(v) => update({ manglik: v })} options={masters.manglik} placeholder="Does not matter" />
        </div>
        <div className="fgroup">
          <Toggle checked={f.with_photo} onChange={(v) => update({ with_photo: v })} label="Only profiles with photo" />
          <Toggle checked={f.verified_only} onChange={(v) => update({ verified_only: v })} label="Only verified profiles" />
        </div>
        <div className="fgroup">
          <h3>Search by profile ID</h3>
          <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); update({ profile_id: pid.trim() }); setDrawer(false); }}>
            <input type="text" value={pid} placeholder="SV100123" onChange={(e) => setPid(e.target.value)} aria-label="Profile ID" />
            <button type="submit" className="btn btn-ghost btn-sm">Find</button>
          </form>
        </div>
      </aside>

      <section>
        <div className="results-head">
          <div>
            <h1 className="page-title">Search profiles</h1>
            <div className="muted" aria-live="polite">{loading ? 'Searching…' : `${data.total} ${data.total === 1 ? 'profile' : 'profiles'} found`}</div>
          </div>
          <div className="row">
            <button type="button" className="btn btn-ghost btn-sm filter-fab" onClick={() => setDrawer(true)}>
              <Icon name="filter" size={16} /> Filters{chips.length ? ` (${chips.length})` : ''}
            </button>
            {saved.length > 0 && (
              <Select value="" aria-label="Saved searches" placeholder="Saved searches"
                options={saved.map((s) => ({ value: s.query, label: s.name }))}
                onChange={(q) => { if (q) setParams(q, { replace: true }); }} />
            )}
            {user && user.role !== 'admin' && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSaving('My search')}>Save this search</button>
            )}
            <Select value={f.sort} onChange={(v) => update({ sort: v })} aria-label="Sort by"
              options={[
                { value: 'relevance', label: 'Sort: Recommended' }, { value: 'newest', label: 'Sort: Newest first' },
                { value: 'active', label: 'Sort: Recently active' }, { value: 'age_asc', label: 'Sort: Youngest first' },
                { value: 'age_desc', label: 'Sort: Oldest first' },
              ]} />
          </div>
        </div>

        {chips.length > 0 && (
          <div className="chips">
            {chips.map((c) => (
              <span className="chip" key={c.label}>{c.label}
                <button type="button" aria-label={`Remove filter ${c.label}`} onClick={() => update(c.clear)}><Icon name="x" size={13} /></button>
              </span>
            ))}
          </div>
        )}

        {loading && !data && <Loading label="Searching" />}
        {data && data.items.length === 0 && !loading && (
          <Empty title="No profiles match these filters">
            <span>Remove a filter or widen the age range to see more profiles.</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearAll}>Clear all filters</button>
          </Empty>
        )}
        {data && data.items.length > 0 && (
          <div className="results" style={{ opacity: loading ? 0.6 : 1 }}>
            {data.items.map((p) => (
              <ProfileRow key={p.id} p={p}>
                {user && user.role !== 'admin' && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleShortlist(p)} aria-pressed={shortlist.has(p.id)}>
                    <Icon name="star" size={15} /> {shortlist.has(p.id) ? 'Shortlisted' : 'Shortlist'}
                  </button>
                )}
                {(!user || user.role !== 'admin') && (
                  <button type="button" className="btn btn-ghost btn-sm" disabled={sent.has(p.id)}
                    onClick={() => sendInterest(p.id, () => setSent(new Set([...sent, p.id])))}>
                    <Icon name="heart" size={15} /> {sent.has(p.id) ? 'Interest sent' : 'Send interest'}
                  </button>
                )}
                <Link to={`/profile/${p.id}`} className="btn btn-primary btn-sm">View profile</Link>
              </ProfileRow>
            ))}
          </div>
        )}
        {data && <Pager page={data.page} pages={data.pages} onPage={(n) => { update({ page: n }); window.scrollTo({ top: 0 }); }} />}
      </section>

      {saving !== null && (
        <Modal title="Save this search" onClose={() => setSaving(null)}>
          <form onSubmit={saveSearch} className="stack">
            <Field label="Name for this search" hint="You can run it again from the Saved searches list.">
              <input type="text" value={saving} maxLength={60} onChange={(e) => setSaving(e.target.value)} autoFocus />
            </Field>
            <div className="row-end">
              <button type="button" className="btn btn-ghost" onClick={() => setSaving(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save search</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
