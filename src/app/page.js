'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';
import { BENVENUTO_HOME, NOVITA_SITO } from '../data/contenutiHome';

function ContatoriHome({ libriDisponibili = '—', tokenScambiati = '—' }) {
  return (
    <div className="grid-2" style={{ marginTop: '18px', marginBottom: '20px' }}>
      <div className="info-box" style={{ marginBottom: 0 }}>
        <div className="info-row">
          <span className="info-label">Libri attualmente disponibili</span>
          <strong>{libriDisponibili}</strong>
        </div>
      </div>

      <div className="info-box" style={{ marginBottom: 0 }}>
        <div className="info-row">
          <span className="info-label">Token totali scambiati</span>
          <strong>{tokenScambiati}</strong>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const [sessione, setSessione] = useState(null);
  const [controlloSessione, setControlloSessione] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSessione(session);
      setControlloSessione(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessione(session);
      setControlloSessione(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <section className="card">
        <h1 className="title">{BENVENUTO_HOME.titolo}</h1>
        <p
          style={{
            marginTop: '12px',
            marginBottom: !controlloSessione && !sessione ? '8px' : 0,
            whiteSpace: 'pre-line',
          }}
        >
          {BENVENUTO_HOME.testo}
        </p>

        <ContatoriHome libriDisponibili="—" tokenScambiati="—" />

        {!controlloSessione && !sessione && (
          <Link href="/accedi" className="btn-primary">
            Accedi o registrati
          </Link>
        )}
      </section>

      <section className="card">
        <h2 className="title" style={{ fontSize: '20px' }}>
          Bacheca novità
        </h2>
        <p className="subtitle" style={{ marginBottom: '16px' }}>
          Aggiornamenti sul progetto e sulle funzionalità attive.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {NOVITA_SITO.map((item) => (
            <article
              key={item.id}
              className="info-box"
              style={{ marginBottom: 0 }}
            >
              <div
                style={{
                  fontSize: '12px',
                  color: 'var(--muted)',
                  marginBottom: '4px',
                }}
              >
                {new Date(item.data).toLocaleDateString('it-IT')}
              </div>
              <strong style={{ display: 'block', marginBottom: '6px' }}>
                {item.titolo}
              </strong>
              <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{item.testo}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
