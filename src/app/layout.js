'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';
import './globals.css';

export default function RootLayout({ children }) {
  const [autenticato, setAutenticato] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setAutenticato(Boolean(session));
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAutenticato(Boolean(session));
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  return (
    <html lang="it">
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
              {autenticato ? (
                <Link href="/profilo" className="nav-link">
                  Il mio profilo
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
