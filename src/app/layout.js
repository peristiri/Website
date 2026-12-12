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

const VOCI_NAVIGAZIONE = [
  { href: '/', label: 'Home' },
  { href: '/libreria', label: 'Libreria Personale' },
  { href: '/scambi', label: 'Bacheca Scambi' },
];

export default function RootLayout({ children }) {
  const pathname = usePathname();
  const [autenticato, setAutenticato] = useState(false);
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
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAutenticato(Boolean(session));
      caricaDatiUtente(session?.user?.id);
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setSidebarAperta((prev) => !prev)}
                aria-expanded={sidebarAperta}
                aria-label={sidebarAperta ? 'Chiudi menu laterale' : 'Apri menu laterale'}
                title={sidebarAperta ? 'Chiudi menu laterale' : 'Apri menu laterale'}
                style={{
                  background: 'transparent',
                  border: '1px solid currentColor',
                  borderRadius: 6,
                  padding: '0.35rem 0.6rem',
                  cursor: 'pointer',
                  color: 'inherit',
                  fontSize: '1rem',
                  lineHeight: 1,
                }}
              >
                ☰
              </button>
              <Link href="/" className="brand">
                Scambio Libri Roma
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
            </div>
          </div>
        </header>

        <div
          style={{
            display: 'flex',
            minHeight: 'calc(100vh - 60px)',
          }}
        >
          {sidebarAperta && (
            <aside
              aria-label="Navigazione principale"
              style={{
                width: 220,
                flexShrink: 0,
                borderRight: '1px solid var(--border, rgba(128, 128, 128, 0.25))',
                padding: '1.25rem 0.9rem',
              }}
            >
              <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {VOCI_NAVIGAZIONE.map((voce) => {
                  const attiva =
                    voce.href === '/'
                      ? pathname === '/'
                      : pathname.startsWith(voce.href);

                  return (
                    <Link
                      key={voce.href}
                      href={voce.href}
                      onClick={() => {
                        if (window.innerWidth < 768) {
                          setSidebarAperta(false);
                        }
                      }}
                      className="nav-link"
                      style={{
                        display: 'block',
                        padding: '0.55rem 0.75rem',
                        borderRadius: 6,
                        fontWeight: attiva ? 600 : 400,
                        background: attiva ? 'rgba(128, 128, 128, 0.14)' : 'transparent',
                      }}
                    >
                      {voce.label}
                    </Link>
                  );
                })}
              </nav>
            </aside>
          )}

          <main className="container" style={{ flex: 1 }}>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
