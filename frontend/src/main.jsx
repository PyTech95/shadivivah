import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './app';
import { Footer, Header, RequireAuth, Toasts, UpgradePrompt } from './components';
import Admin from './pages/Admin';
import { Login, Register } from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Home from './pages/Home';
import Plans from './pages/Plans';
import ProfileView from './pages/ProfileView';
import Search from './pages/Search';
import { About, Contact, Help, NotFound, Privacy, Safety, Stories, Terms } from './pages/Static';
import '@fontsource/rozha-one/400.css';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/500.css';
import '@fontsource/mukta/600.css';
import '@fontsource/mukta/700.css';
import './styles.css';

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

function App() {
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
