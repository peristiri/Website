'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';

export default function AccediPage() {
  const router = useRouter();
  const [modalitaRegistrazione, setModalitaRegistrazione] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nomeUtente, setNomeUtente] = useState('');
  const [messaggio, setMessaggio] = useState('');
  const [errore, setErrore] = useState('');
  const [invioInCorso, setInvioInCorso] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        router.replace('/profilo');
      }
    });
  }, [router]);

  async function gestisciAccesso(e) {
    e.preventDefault();
    setErrore('');
    setMessaggio('');
    setInvioInCorso(true);

    if (modalitaRegistrazione) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { nome_utente: nomeUtente },
        },
      });

      if (error) {
        setErrore(error.message);
      } else {
        setMessaggio('Account creato. Reindirizzamento al profilo...');
        router.push('/profilo');
        router.refresh();
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setErrore('Email o password non corretti.');
      } else {
        router.push('/profilo');
        router.refresh();
      }
    }

    setInvioInCorso(false);
  }

  return (
    <div className="card">
      <h1 className="title">
        {modalitaRegistrazione ? 'Crea un account' : 'Accedi'}
      </h1>
      <p className="subtitle">
        {modalitaRegistrazione
          ? 'Registrati per impostare il tuo profilo e partecipare agli scambi.'
          : 'Inserisci le tue credenziali per entrare.'}
      </p>

      {errore && <div className="alert-error">{errore}</div>}
      {messaggio && <div className="alert-success">{messaggio}</div>}

      <form onSubmit={gestisciAccesso}>
        {modalitaRegistrazione && (
          <div>
            <label className="label">Nome utente</label>
            <input
              type="text"
              required
              placeholder="Es. Marco_Roma"
              value={nomeUtente}
              onChange={(e) => setNomeUtente(e.target.value)}
              className="input"
            />
          </div>
        )}

        <div>
          <label className="label">Email</label>
          <input
            type="email"
            required
            placeholder="nome@esempio.it"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input"
          />
        </div>

        <div>
          <label className="label">Password</label>
          <input
            type="password"
            required
            minLength={6}
            placeholder="Minimo 6 caratteri"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input"
          />
        </div>

        <button type="submit" className="btn-primary" disabled={invioInCorso}>
          {invioInCorso
            ? 'Attendere...'
            : modalitaRegistrazione
              ? 'Registrati'
              : 'Accedi'}
        </button>

        <p
          style={{
            textAlign: 'center',
            fontSize: '14px',
            marginTop: '20px',
            marginBottom: 0,
            color: 'var(--muted)',
          }}
        >
          {modalitaRegistrazione ? 'Hai già un account? ' : 'Non hai ancora un account? '}
          <button
            type="button"
            onClick={() => {
              setModalitaRegistrazione(!modalitaRegistrazione);
              setErrore('');
              setMessaggio('');
            }}
            className="btn-link"
          >
            {modalitaRegistrazione ? 'Accedi' : 'Registrati'}
          </button>
        </p>
      </form>
    </div>
  );
}
