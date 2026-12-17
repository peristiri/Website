'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';

export default function AccediPage() {
  const router = useRouter();
  const [modalitaRegistrazione, setModalitaRegistrazione] = useState(false);
  const [modalitaRecupero, setModalitaRecupero] = useState(false);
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

  async function gestisciRecuperoPassword() {
    setErrore('');
    setMessaggio('');

    if (!email.trim()) {
      setErrore('Inserisci la tua email per ricevere il link di recupero.');
      return;
    }

    setInvioInCorso(true);
    try {
      const redirectTo = `${window.location.origin}/aggiorna-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      });

      if (error) {
        setErrore(error.message || 'Impossibile inviare l’email di recupero.');
      } else {
        setMessaggio(
          'Se l’indirizzo è associato a un account, ti abbiamo inviato un link per reimpostare la password.'
        );
      }
    } catch (err) {
      setErrore(err.message || 'Impossibile inviare l’email di recupero.');
    } finally {
      setInvioInCorso(false);
    }
  }

  async function gestisciAccesso(e) {
    e.preventDefault();
    setErrore('');
    setMessaggio('');

    if (modalitaRecupero) {
      await gestisciRecuperoPassword();
      return;
    }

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

  let titolo = 'Accedi';
  let sottotitolo = 'Inserisci le tue credenziali per entrare.';
  let testoBottone = invioInCorso ? 'Attendere...' : 'Accedi';

  if (modalitaRecupero) {
    titolo = 'Recupera password';
    sottotitolo = 'Inserisci la tua email: ti invieremo un link per impostare una nuova password.';
    testoBottone = invioInCorso ? 'Invio link...' : 'Invia link di recupero';
  } else if (modalitaRegistrazione) {
    titolo = 'Crea un account';
    sottotitolo = 'Registrati per impostare il tuo profilo e partecipare agli scambi.';
    testoBottone = invioInCorso ? 'Attendere...' : 'Registrati';
  }

  return (
    <div className="card">
      <h1 className="title">{titolo}</h1>
      <p className="subtitle">{sottotitolo}</p>

      {errore && <div className="alert-error">{errore}</div>}
      {messaggio && <div className="alert-success">{messaggio}</div>}

      <form onSubmit={gestisciAccesso}>
        {!modalitaRecupero && modalitaRegistrazione && (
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

        {!modalitaRecupero && (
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
        )}

        {!modalitaRecupero && !modalitaRegistrazione && (
          <div style={{ textAlign: 'right', marginTop: '-6px', marginBottom: '14px' }}>
            <button
              type="button"
              onClick={() => {
                setModalitaRecupero(true);
                setErrore('');
                setMessaggio('');
              }}
              className="btn-link"
              style={{ fontSize: '13px' }}
            >
              Password dimenticata?
            </button>
          </div>
        )}

        <button type="submit" className="btn-primary" disabled={invioInCorso}>
          {testoBottone}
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
          {modalitaRecupero ? (
            <button
              type="button"
              onClick={() => {
                setModalitaRecupero(false);
                setErrore('');
                setMessaggio('');
              }}
              className="btn-link"
            >
              Torna al login
            </button>
          ) : (
            <>
              {modalitaRegistrazione ? 'Hai già un account? ' : 'Non hai ancora un account? '}
              <button
                type="button"
                onClick={() => {
                  setModalitaRegistrazione(!modalitaRegistrazione);
                  setModalitaRecupero(false);
                  setErrore('');
                  setMessaggio('');
                }}
                className="btn-link"
              >
                {modalitaRegistrazione ? 'Accedi' : 'Registrati'}
              </button>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
