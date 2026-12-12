'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function HomePage() {
  const [sessione, setSessione] = useState(null);
  const [profilo, setProfilo] = useState(null);
  const [caricamento, setCaricamento] = useState(true);

  const [modalitaRegistrazione, setModalitaRegistrazione] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nomeUtente, setNomeUtente] = useState('');

  const [nuovoNomeUtente, setNuovoNomeUtente] = useState('');
  const [messaggio, setMessaggio] = useState('');
  const [errore, setErrore] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSessione(session);
      if (session) caricaProfilo(session.user.id);
      else setCaricamento(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessione(session);
      if (session) caricaProfilo(session.user.id);
      else {
        setProfilo(null);
        setCaricamento(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function caricaProfilo(userId) {
    setCaricamento(true);
    const { data, error } = await supabase
      .from('profili')
      .select('id, email, nome_utente, data_creazione')
      .eq('id', userId)
      .single();

    if (error) {
      setErrore('Impossibile caricare il profilo.');
    } else {
      setProfilo(data);
      setNuovoNomeUtente(data.nome_utente);
    }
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

  async function aggiornaNomeUtente(e) {
    e.preventDefault();
    setErrore('');
    setMessaggio('');

    if (!nuovoNomeUtente.trim()) {
      setErrore('Il nome utente non può essere vuoto.');
      return;
    }

    const { error } = await supabase
      .from('profili')
      .update({ nome_utente: nuovoNomeUtente.trim() })
      .eq('id', profilo.id);

    if (error) {
      setErrore('Errore durante il salvataggio.');
    } else {
      setProfilo({ ...profilo, nome_utente: nuovoNomeUtente.trim() });
      setMessaggio('Nome utente aggiornato.');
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
      <h1 className="title">
        {sessione ? 'Il tuo profilo' : modalitaRegistrazione ? 'Crea un account' : 'Bentornato'}
      </h1>
      <p className="subtitle">
        {sessione
          ? 'Gestisci i tuoi dati da lettore sulla piattaforma.'
          : 'Scambia libri a mano nei quartieri e nelle stazioni di Roma.'}
      </p>

      {errore && <div className="alert-error">{errore}</div>}
      {messaggio && <div className="alert-success">{messaggio}</div>}

      {!sessione ? (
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
      ) : (
        profilo && (
          <div>
            <div className="info-box">
              <div className="info-row">
                <span className="info-label">Email</span>
                <strong>{profilo.email}</strong>
              </div>
              <div className="info-row">
                <span className="info-label">Iscritto dal</span>
                <strong>{new Date(profilo.data_creazione).toLocaleDateString('it-IT')}</strong>
              </div>
            </div>

            <form onSubmit={aggiornaNomeUtente}>
              <label className="label">Nome utente</label>
              <input
                type="text"
                required
                value={nuovoNomeUtente}
                onChange={(e) => setNuovoNomeUtente(e.target.value)}
                className="input"
              />
              <button type="submit" className="btn-primary">
                Salva modifiche
              </button>
            </form>

            <button type="button" onClick={esci} className="btn-secondary">
              Esci dall&apos;account
            </button>
          </div>
        )
      )}
    </div>
  );
}
