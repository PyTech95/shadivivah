// App-wide state: the logged-in member, site settings/drop-down lists, toasts and the upgrade prompt.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from './api';
import { IS_APP } from './platform';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [meta, setMeta] = useState(null);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);
  const [waking, setWaking] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [paywall, setPaywall] = useState(null);

  const toast = useCallback((text, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); return null; }
    try {
      const u = await api('/me');
      setUser(u);
      return u;
    } catch (e) {
      if (e.status === 401 || e.status === 403) { setToken(null); setUser(null); }
      return null;
    }
  }, []);

  const loadMeta = useCallback(async () => {
    // A server that was asleep can take a while to answer the first call: say so instead of looking frozen.
    const slow = setTimeout(() => setWaking(true), 3500);
    try {
      setMeta(await api('/meta'));
      setOffline(false);
      return true;
    } catch {
      setOffline(true);
      return false;
    } finally {
      clearTimeout(slow);
      setWaking(false);
    }
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer = 0;
    (async () => {
      let ok = await loadMeta();
      await refresh();
      setReady(true);
      // In the app there is no reload button, so keep trying until the server answers.
      const retry = async () => {
        if (stopped || ok) return;
        ok = await loadMeta();
        if (ok) await refresh();
        else timer = setTimeout(retry, 7000);
      };
      if (!ok && IS_APP) timer = setTimeout(retry, 7000);
    })();
    return () => { stopped = true; clearTimeout(timer); };
  }, [loadMeta, refresh]);

  const login = useCallback(async (identifier, password) => {
    const r = await api('/auth/login', { method: 'POST', body: { identifier, password } });
    setToken(r.token);
    setUser(r.user);
    return r.user;
  }, []);

  const register = useCallback(async (payload) => {
    const r = await api('/auth/register', { method: 'POST', body: payload });
    setToken(r.token);
    setUser(r.user);
    return r.user;
  }, []);

  const logout = useCallback(() => { setToken(null); setUser(null); }, []);

  // Call with an API error; opens the upgrade prompt when the error is a plan limit. Returns true if handled.
  const handleLimit = useCallback((err) => {
    if (err && err.status === 402) {
      setPaywall({ code: err.code, message: err.message });
      return true;
    }
    return false;
  }, []);

  const value = useMemo(() => ({
    user, setUser, meta, ready, offline, waking, toasts, toast, refresh, loadMeta, login, register, logout,
    paywall, setPaywall, handleLimit,
    masters: meta?.masters || null,
    site: meta?.settings || { site_name: 'ShadiVivah.com' },
  }), [user, meta, ready, offline, waking, toasts, toast, refresh, loadMeta, login, register, logout, paywall, handleLimit]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
