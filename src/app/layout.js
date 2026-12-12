'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';
import './globals.css';

const SCRIPT_TEMA_INIZIALE = `
(function() {
  try {
    var salvato = localStorage.getItem('tema');
    var preferenzaSistema = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var tema = salvato || preferenzaSistema;
    document.documentElement.setAttribute('data-theme', tema);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  const [autenticato, setAutenticato] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [iniziale, setIniziale] = useState('?');
  const [tema, setTema] = useState('light');

  const caricaDatiUtente = useCallback(async (uid) => {
    if (!uid) {
      setAvatarUrl('');
      setIniziale('?');
      return;
    }

    const [{ data: profilo }, { data: dettagli }] = await Promise.all([
      supabase
        .from('profili')
        .select('nome_utente')
        .eq('id', uid)
        .maybeSingle(),
      supabase
        .from('profili_dettagli')
        .select('avatar_url')
        .eq('id', uid)
        .maybeSingle(),
    ]);

    const nome = profilo?.nome_utente?.trim();
    setIniziale(nome ? nome.charAt(0).toUpperCase() : '?');
    setAvatarUrl(dettagli?.avatar_url || '');
  }, []);

  useEffect(() => {
    const temaAttuale =
      document.documentElement.getAttribute('data-theme') || 'light';
    setTema(temaAttuale);

    supabase.auth.getSession().then(({ data: { session } }) => {
      setAutenticato(Boolean(session));
      caricaDatiUtente(session?.user?.id);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAutenticato(Boolean(session));
      caricaDatiUtente(session?.user?.id);
    });

    const gestisciAggiornamentoProfilo = () => {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user?.id) {
          caricaDatiUtente(session.user.id);
        }
      });
    };

    window.addEventListener('profilo-aggiornato', gestisciAggiornamentoProfilo);

    return () => {
      listener.subscription.unsubscribe();
      window.removeEventListener('profilo-aggiornato', gestisciAggiornamentoProfilo);
    };
  }, [caricaDatiUtente]);

  function cambiaTema() {
    const nuovoTema = tema === 'dark' ? 'light' : 'dark';
    setTema(nuovoTema);
    document.documentElement.setAttribute('data-theme', nuovoTema);
    try {
      localStorage.setItem('tema', nuovoTema);
    } catch (_e) {}
  }

  return (
    <html lang="it" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA_INIZIALE }} />
      </head>
      <body>
        <header className="topbar">
          <div className="topbar-inner">
            <Link href="/" className="brand">
              Scambio Libri Roma
            </Link>
            <nav className="nav-links">
              <Link href="/" className="nav-link">
                Home
              </Link>
              <Link href="/libreria" className="nav-link">
                Libreria
              </Link>
              <Link href="/test-isbn" className="topbar-test-link">
                Test ISBN
              </Link>

              <button
                type="button"
                role="switch"
                aria-checked={tema === 'dark'}
                onClick={cambiaTema}
                className="theme-switch"
                aria-label={tema === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
                title={tema === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
              >
                <span className="theme-switch-icon theme-switch-sun" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                </span>

                <span className="theme-switch-icon theme-switch-moon" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                  </svg>
                </span>

                <span className="theme-switch-thumb" aria-hidden="true" />
              </button>

              {autenticato ? (
                <Link
                  href="/profilo"
                  className="nav-avatar-link"
                  aria-label="Il mio profilo"
                  title="Il mio profilo"
                >
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Il mio profilo" className="nav-avatar-img" />
                  ) : (
                    <span className="nav-avatar-placeholder">{iniziale}</span>
                  )}
                </Link>
              ) : (
                <Link href="/accedi" className="nav-link">
                  Accedi
                </Link>
              )}
            </nav>
          </div>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
