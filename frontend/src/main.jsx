import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './app';
import { AppTabs, Footer, Header, RequireAuth, Toasts, UpgradePrompt } from './components';
import { IS_APP } from './platform';
import Admin from './pages/Admin';
import { Login, Register } from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Home from './pages/Home';
import Plans from './pages/Plans';
import ProfileView from './pages/ProfileView';
import Search from './pages/Search';
import { About, Contact, Help, NotFound, Privacy, Safety, Stories, Terms } from './pages/Static';
import '@fontsource/lexend/400.css';
import '@fontsource/lexend/500.css';
import '@fontsource/lexend/600.css';
import '@fontsource/lato/400.css';
import '@fontsource/lato/700.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/700.css';
import './styles.css';
import './theme.css';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Title() {
  const { site } = useApp();
  useEffect(() => { document.title = `${site.site_name} – Matrimony for brides, grooms and their families`; }, [site.site_name]);
  return null;
}

// App build only: phone back button, and the bottom tabs step aside while the keyboard is open.
function useAppShell() {
  useEffect(() => {
    if (!IS_APP) return undefined;
    const root = document.documentElement;
    root.classList.add('app');
    const typing = (e) => /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !/^(checkbox|radio|file|range|button|submit)$/.test(e.target.type);
    const onIn = (e) => { if (typing(e)) root.classList.add('typing'); };
    const onOut = () => root.classList.remove('typing');
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    let handle = null;
    let gone = false;
    import('@capacitor/app').then(({ App: Native }) => Native.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) window.history.back(); else Native.exitApp();
    })).then((h) => { if (gone) h.remove(); else handle = h; }).catch(() => { /* opened in a browser: no phone back button */ });
    return () => { gone = true; if (handle) handle.remove(); document.removeEventListener('focusin', onIn); document.removeEventListener('focusout', onOut); };
  }, []);
}

function App() {
  useAppShell();
  return (
    <>
      <ScrollToTop />
      <Title />
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/profile/:id" element={<RequireAuth><ProfileView /></RequireAuth>} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/plans" element={<Plans />} />
          <Route path="/stories" element={<Stories />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/help" element={<Help />} />
          <Route path="/safety" element={<Safety />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/my/*" element={<RequireAuth><Dashboard /></RequireAuth>} />
          <Route path="/admin/*" element={<RequireAuth admin><Admin /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      {IS_APP && <AppTabs />}
      <Toasts />
      <UpgradePrompt />
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppProvider>
        <App />
      </AppProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
