'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';

export default function HomePage() {
  const [sessione, setSessione] = useState(null);
  const [profilo, setProfilo] = useState(null);
  const [dettagli, setDettagli] = useState(null);
  const [caricamento, setCaricamento] = useState(true);

  const [modalitaRegistrazione, setModalitaRegistrazione] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nomeUtente, setNomeUtente] = useState('');

  const [messaggio, setMessaggio] = useState('');
  const [errore, setErrore] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSessione(session);
      if (session) caricaDatiUtente(session.user.id);
      else setCaricamento(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessione(session);
      if (session) caricaDatiUtente(session.user.id);
      else {
        setProfilo(null);
        setDettagli(null);
        setCaricamento(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function caricaDatiUtente(userId) {
    setCaricamento(true);
    const [{ data: datoProfilo }, { data: datoDettagli }] = await Promise.all([
      supabase
        .from('profili')
        .select('id, nome_utente, data_creazione')
        .eq('id', userId)
        .single(),
      supabase
        .from('profili_dettagli')
        .select('citta, quartiere, descrizione, avatar_url')
        .eq('id', userId)
        .maybeSingle(),
    ]);

    setProfilo(datoProfilo);
    setDettagli(datoDettagli);
    setCaricamento(false);
  }

  async function gestisciAccesso(e) {
    e.preventDefault();
    setErrore('');
    setMessaggio('');

    if (modalitaRegistrazione) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { nome_utente: nomeUtente },
        },
      });
      if (error) setErrore(error.message);
      else setMessaggio('Account creato. Accesso in corso...');
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) setErrore('Email o password non corretti.');
    }
  }

  async function esci() {
    await supabase.auth.signOut();
    setMessaggio('');
    setErrore('');
  }

  if (caricamento) {
    return <p style={{ textAlign: 'center', color: 'var(--muted)' }}>Caricamento...</p>;
  }

  return (
    <div className="card">
      {!sessione ? (
        <>
          <h1 className="title">
            {modalitaRegistrazione ? 'Crea un account' : 'Bentornato'}
          </h1>
          <p className="subtitle">
            Scambia libri a mano nei quartieri e nelle stazioni di Roma.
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

            <button type="submit" className="btn-primary">
              {modalitaRegistrazione ? 'Registrati' : 'Accedi'}
            </button>

            <p style={{ textAlign: 'center', fontSize: '14px', marginTop: '20px', marginBottom: 0, color: 'var(--muted)' }}>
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
        </>
      ) : (
        profilo && (
          <>
            <div className="avatar-section">
              {dettagli?.avatar_url ? (
                <img src={dettagli.avatar_url} alt={profilo.nome_utente} className="avatar-img" />
              ) : (
                <div className="avatar-placeholder">
                  {profilo.nome_utente?.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <h1 className="title" style={{ marginBottom: '2px' }}>
                  Ciao, {profilo.nome_utente}
                </h1>
                <p style={{ margin: 0, fontSize: '14px', color: 'var(--muted)' }}>
                  {dettagli?.quartiere
                    ? `${dettagli.citta || 'Roma'} · ${dettagli.quartiere}`
                    : 'Quartiere di scambio non ancora impostato'}
                </p>
              </div>
            </div>

            {dettagli?.descrizione && (
              <p style={{ fontSize: '14px', marginTop: 0, marginBottom: '20px', color: 'var(--text)' }}>
                {dettagli.descrizione}
              </p>
            )}

            <Link href="/profilo" className="btn-primary">
              Modifica profilo e quartiere
            </Link>

            <button type="button" onClick={esci} className="btn-secondary">
              Esci dall&apos;account
            </button>
          </>
        )
      )}
    </div>
  );
}
