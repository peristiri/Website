'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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

const SEZIONI_NAVIGAZIONE = [
  {
    titolo: 'Esplora',
    voci: [
      { href: '/', label: 'Home', privata: false },
      { href: '/scambi', label: 'Bacheca Scambi', privata: false },
      { href: '/informazioni', label: 'Informazioni', privata: false },
    ],
  },
  {
    titolo: 'Area Personale',
    voci: [
      { href: '/miei-scambi', label: 'I Miei Scambi', privata: true },
      { href: '/libreria', label: 'Libreria', privata: true },
      { href: '/portafoglio', label: 'Portafoglio', privata: true },
      { href: '/profilo', label: 'Profilo', privata: true },
    ],
  },
];

export default function RootLayout({ children }) {
  const pathname = usePathname();
  const [autenticato, setAutenticato] = useState(false);
  const [verificaAuth, setVerificaAuth] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [iniziale, setIniziale] = useState('?');
  const [tema, setTema] = useState('light');
  const [sidebarAperta, setSidebarAperta] = useState(true);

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

    if (window.innerWidth < 768) {
      setSidebarAperta(false);
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setAutenticato(Boolean(session));
      caricaDatiUtente(session?.user?.id);
      setVerificaAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAutenticato(Boolean(session));
      caricaDatiUtente(session?.user?.id);
      setVerificaAuth(false);
    });

    const gestisciAggiornamentoProfilo = () => {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user?.id) {
          caricaDatiUtente(session?.user?.id);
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button
                type="button"
                onClick={() => setSidebarAperta((prev) => !prev)}
                aria-expanded={sidebarAperta}
                aria-label={sidebarAperta ? 'Chiudi menu laterale' : 'Apri menu laterale'}
                title={sidebarAperta ? 'Chiudi menu laterale' : 'Apri menu laterale'}
                className="btn-compact"
              >
                ☰
              </button>
              <Link href="/" className="brand">
                BookLoop
              </Link>
            </div>

            <div className="nav-links">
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

              {verificaAuth ? (
                <span
                  className="nav-link"
                  style={{ opacity: 0.6, pointerEvents: 'none' }}
                  aria-hidden="true"
                >
                  ...
                </span>
              ) : autenticato ? (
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
            </div>
          </div>
        </header>

        <div className="app-shell">
          {sidebarAperta && (
            <aside className="app-sidebar" aria-label="Navigazione principale">
              <nav className="app-sidebar-nav">
                {SEZIONI_NAVIGAZIONE.map((sezione, idx) => (
                  <div
                    key={sezione.titolo}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      marginTop: idx === 0 ? 0 : '18px',
                      paddingTop: idx === 0 ? 0 : '14px',
                      borderTop:
                        idx === 0 ? 'none' : '1px solid var(--border, rgba(128,128,128,0.2))',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: 'var(--text, currentColor)',
                        opacity: 0.78,
                        padding: '0 10px 6px',
                      }}
                    >
                      {sezione.titolo}
                    </div>

                    {sezione.voci.map((voce) => {
                      const bloccata = voce.privata && !verificaAuth && !autenticato;
                      const attiva =
                        voce.href === '/'
                          ? pathname === '/'
                          : pathname.startsWith(voce.href);

                      if (bloccata) {
                        return (
                          <span
                            key={voce.href}
                            className="app-sidebar-link"
                            title="Accedi per sbloccare"
                            aria-disabled="true"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              opacity: 0.55,
                              cursor: 'not-allowed',
                              color: 'var(--muted)',
                            }}
                          >
                            <span>{voce.label}</span>
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                            </svg>
                          </span>
                        );
                      }

                      return (
                        <Link
                          key={voce.href}
                          href={voce.href}
                          onClick={() => {
                            if (window.innerWidth < 768) {
                              setSidebarAperta(false);
                            }
                          }}
                          className={`app-sidebar-link ${attiva ? 'is-active' : ''}`}
                        >
                          {voce.label}
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </nav>
            </aside>
          )}

          <main className="app-main">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
