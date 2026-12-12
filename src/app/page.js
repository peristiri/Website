'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function HomePage() {
  const [sessione, setSessione] = useState(null);
  const [profilo, setProfilo] = useState(null);
  const [caricamento, setCaricamento] = useState(true);

  // Campi autenticazione
  const [modalitaRegistrazione, setModalitaRegistrazione] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nomeUtente, setNomeUtente] = useState('');

  // Campo modifica profilo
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
      else setMessaggio('Account creato! Accesso in corso...');
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) setErrore('Credenziali non valide.');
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

  const cardStyle = {
    backgroundColor: '#ffffff',
    padding: '24px',
    borderRadius: '10px',
    border: '1px solid #e5e7eb',
  };

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    marginTop: '6px',
    marginBottom: '16px',
    borderRadius: '6px',
    border: '1px solid #d1d5db',
    fontSize: '15px',
    boxSizing: 'border-box',
  };

  const buttonStyle = {
    width: '100%',
    padding: '11px',
    backgroundColor: '#1f2937',
    color: '#ffffff',
    border: 'none',
    borderRadius: '6px',
    fontSize: '15px',
    fontWeight: '600',
    cursor: 'pointer',
  };

  if (caricamento) {
    return <p style={{ textAlign: 'center' }}>Caricamento...</p>;
  }

  return (
    <div style={cardStyle}>
      <h1 style={{ fontSize: '22px', marginTop: 0, marginBottom: '4px' }}>
        Scambio Libri Roma
      </h1>
      <p style={{ fontSize: '14px', color: '#6b7280', marginTop: 0, marginBottom: '24px' }}>
        {sessione ? 'Il tuo profilo lettore' : 'Accedi o registrati per iniziare'}
      </p>

      {errore && (
        <p style={{ color: '#b91c1c', backgroundColor: '#fef2f2', padding: '10px', borderRadius: '6px', fontSize: '14px' }}>
          {errore}
        </p>
      )}
      {messaggio && (
        <p style={{ color: '#065f46', backgroundColor: '#ecfdf5', padding: '10px', borderRadius: '6px', fontSize: '14px' }}>
          {messaggio}
        </p>
      )}

      {!sessione ? (
        <form onSubmit={gestisciAccesso}>
          {modalitaRegistrazione && (
            <div>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Nome utente</label>
              <input
                type="text"
                required
                placeholder="Es. Marco_Roma"
                value={nomeUtente}
                onChange={(e) => setNomeUtente(e.target.value)}
                style={inputStyle}
              />
            </div>
          )}

          <div>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Email</label>
            <input
              type="email"
              required
              placeholder="nome@esempio.it"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Password</label>
            <input
              type="password"
              required
              minLength={6}
              placeholder="Minimo 6 caratteri"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={inputStyle}
            />
          </div>

          <button type="submit" style={buttonStyle}>
            {modalitaRegistrazione ? 'Crea account' : 'Accedi'}
          </button>

          <p style={{ textAlign: 'center', fontSize: '14px', marginTop: '16px', marginBottom: 0 }}>
            {modalitaRegistrazione ? 'Hai già un account? ' : 'Non hai ancora un account? '}
            <button
              type="button"
              onClick={() => {
                setModalitaRegistrazione(!modalitaRegistrazione);
                setErrore('');
                setMessaggio('');
              }}
              style={{
                background: 'none',
                border: 'none',
                color: '#1f2937',
                fontWeight: '600',
                textDecoration: 'underline',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              {modalitaRegistrazione ? 'Accedi' : 'Registrati'}
            </button>
          </p>
        </form>
      ) : (
        profilo && (
          <div>
            <div style={{ marginBottom: '20px', fontSize: '14px' }}>
              <p style={{ margin: '6px 0' }}>
                <strong>Email:</strong> {profilo.email}
              </p>
              <p style={{ margin: '6px 0' }}>
                <strong>Iscritto dal:</strong>{' '}
                {new Date(profilo.data_creazione).toLocaleDateString('it-IT')}
              </p>
            </div>

            <form onSubmit={aggiornaNomeUtente}>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Nome utente</label>
              <input
                type="text"
                required
                value={nuovoNomeUtente}
                onChange={(e) => setNuovoNomeUtente(e.target.value)}
                style={inputStyle}
              />
              <button type="submit" style={buttonStyle}>
                Salva modifiche
              </button>
            </form>

            <button
              type="button"
              onClick={esci}
              style={{
                ...buttonStyle,
                backgroundColor: 'transparent',
                color: '#4b5563',
                border: '1px solid #d1d5db',
                marginTop: '12px',
              }}
            >
              Esci dall&apos;account
            </button>
          </div>
        )
      )}
    </div>
  );
}
