'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

export default function AggiornaPasswordPage() {
  const [password, setPassword] = useState('');
  const [confermaPassword, setConfermaPassword] = useState('');
  const [sessionePronta, setSessionePronta] = useState(false);
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState('');
  const [completato, setCompletato] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setSessionePronta(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) {
        setSessionePronta(true);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function gestisciAggiornamento(e) {
    e.preventDefault();
    setErrore('');

    if (password.length < 6) {
      setErrore('La password deve avere almeno 6 caratteri.');
      return;
    }

    if (password !== confermaPassword) {
      setErrore('Le due password non coincidono.');
      return;
    }

    setInCorso(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setCompletato(true);
    } catch (err) {
      setErrore(err.message || 'Impossibile aggiornare la password.');
    } finally {
      setInCorso(false);
    }
  }

  return (
    <div className="lp-page">
      <header className="lp-header">
        <h1>Imposta nuova password</h1>
        <p>Scegli una nuova password per il tuo account su Scambio Libri Roma.</p>
      </header>

      <div className="card" style={{ padding: 24, maxWidth: 440 }}>
        {errore && <div className="alert-error">{errore}</div>}

        {completato ? (
          <div>
            <div className="alert-success">Password aggiornata con successo.</div>
            <Link href="/accedi" className="btn-primary" style={{ width: 'auto', marginTop: 12 }}>
              Vai al login
            </Link>
          </div>
        ) : !sessionePronta ? (
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Apri il link ricevuto via email per verificare il recupero password, oppure{' '}
            <Link href="/accedi">torna all&apos;accesso</Link>.
          </p>
        ) : (
          <form onSubmit={gestisciAggiornamento} className="lp-form-stack">
            <div>
              <label htmlFor="nuova-password" className="label">
                Nuova password
              </label>
              <input
                id="nuova-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field-input"
                required
              />
            </div>

            <div>
              <label htmlFor="conferma-password" className="label">
                Conferma nuova password
              </label>
              <input
                id="conferma-password"
                type="password"
                value={confermaPassword}
                onChange={(e) => setConfermaPassword(e.target.value)}
                className="field-input"
                required
              />
            </div>

            <button type="submit" disabled={inCorso} className="btn-primary">
              {inCorso ? 'Salvataggio...' : 'Salva nuova password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
