'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

function formattaData(valoreData) {
  if (!valoreData) return '';
  const d = new Date(valoreData);
  if (Number.isNaN(d.getTime())) return String(valoreData);
  return d.toLocaleDateString('it-IT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formattaImportoPag(importo) {
  const num = Number(importo || 0);
  const segno = num > 0 ? '+' : '';
  return `${segno}${num} Pag`;
}

function ottieniStatoMovimento(stato) {
  switch (stato) {
    case 'WIP':
      return {
        label: 'In corso (WIP)',
        color: 'var(--status-booked)',
      };
    case 'DELETED':
      return {
        label: 'Annullato',
        color: 'var(--muted)',
      };
    case 'COMPLETED':
    default:
      return {
        label: 'Completato',
        color: 'var(--status-available)',
      };
  }
}

export default function PortafoglioPersonalePage() {
  const [utente, setUtente] = useState(null);
  const [controlloAuth, setControlloAuth] = useState(true);

  const [saldoPag, setSaldoPag] = useState(0);
  const [pagBloccati, setPagBloccati] = useState(0);
  const [ultimaModifica, setUltimaModifica] = useState('');
  const [movimenti, setMovimenti] = useState([]);
  const [caricamento, setCaricamento] = useState(false);
  const [errore, setErrore] = useState('');

  const caricaDatiPag = useCallback(async (userId) => {
    if (!userId) return;
    setCaricamento(true);
    setErrore('');

    try {
      const [
        { data: portafoglio, error: errPortafoglio },
        { data: listaMovimenti, error: errMovimenti },
      ] = await Promise.all([
        supabase
          .from('portafogli')
          .select('saldo_pag, pag_bloccati, ultima_modifica')
          .eq('utente_id', userId)
          .maybeSingle(),
        supabase
          .from('movimenti_pag')
          .select('id, importo, descrizione, tipo, stato, creato_il')
          .eq('utente_id', userId)
          .order('creato_il', { ascending: false }),
      ]);

      if (errPortafoglio) throw errPortafoglio;
      if (errMovimenti) throw errMovimenti;

      setSaldoPag(Number(portafoglio?.saldo_pag ?? 0));
      setPagBloccati(Number(portafoglio?.pag_bloccati ?? 0));
      setUltimaModifica(portafoglio?.ultima_modifica || '');
      setMovimenti(listaMovimenti || []);
    } catch (err) {
      setErrore(err.message || 'Impossibile caricare i dati del Portafoglio Personale.');
    } finally {
      setCaricamento(false);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const user = session?.user || null;
      setUtente(user);
      setControlloAuth(false);
      if (user) {
        caricaDatiPag(user.id);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user || null;
      setUtente(user);
      if (user) {
        caricaDatiPag(user.id);
      } else {
        setSaldoPag(0);
        setPagBloccati(0);
        setUltimaModifica('');
        setMovimenti([]);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [caricaDatiPag]);

  if (controlloAuth) {
    return (
      <div className="lp-page">
        <p>Caricamento...</p>
      </div>
    );
  }

  if (!utente) {
    return (
      <div className="lp-page">
        <header className="lp-header">
          <h1>Portafoglio Personale</h1>
          <p>Consulta i tuoi Pag disponibili e lo storico dei movimenti.</p>
        </header>

        <div className="info-box" style={{ marginBottom: 16 }}>
          <strong>I Pag non sono convertibili in denaro</strong>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <p className="subtitle" style={{ marginBottom: 16 }}>
            Effettua l&apos;accesso per visualizzare il tuo Portafoglio Personale.
          </p>
          <Link href="/accedi" className="btn-primary" style={{ width: 'auto' }}>
            Accedi
          </Link>
        </div>
      </div>
    );
  }

  const pagDisponibili = Math.max(0, saldoPag - pagBloccati);

  return (
    <div className="lp-page">
      <header className="lp-header">
        <h1>Portafoglio Personale</h1>
        <p>Controlla i Pag disponibili, quelli bloccati in scambi in corso e lo storico dei movimenti.</p>
      </header>

      <div
        role="note"
        className="info-box"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--accent)',
          marginBottom: 20,
        }}
      >
        <strong>I Pag non sono convertibili in denaro</strong>
      </div>

      {errore && <div className="alert-error">{errore}</div>}

      <div className="lp-content-col">
        <section className="card" style={{ padding: 24 }}>
          <div className="lp-form-row-2" style={{ gap: 20, alignItems: 'baseline' }}>
            <div>
              <div
                className="lp-book-details"
                style={{ marginTop: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}
              >
                Pag disponibili
              </div>
              <div
                className="title"
                style={{ fontSize: 34, marginTop: 6, color: 'var(--accent)' }}
              >
                {caricamento ? '...' : `${pagDisponibili} Pag`}
              </div>
            </div>

            <div>
              <div
                className="lp-book-details"
                style={{ marginTop: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}
              >
                Pag bloccati (scambi in corso)
              </div>
              <div
                className="title"
                style={{
                  fontSize: 28,
                  marginTop: 6,
                  color: pagBloccati > 0 ? 'var(--status-booked)' : 'var(--muted)',
                }}
              >
                {caricamento ? '...' : `${pagBloccati} Pag`}
              </div>
            </div>
          </div>

          <p className="subtitle" style={{ marginTop: 12, marginBottom: 0 }}>
            Saldo complessivo: <strong>{caricamento ? '...' : `${saldoPag} Pag`}</strong> · Valuta
            interna della community utilizzata per gli scambi di libri
            {ultimaModifica ? ` · Aggiornato al ${formattaData(ultimaModifica)}` : ''}.
          </p>
        </section>

        <section>
          <div className="lp-section-head">
            <h2>Storico movimenti ({movimenti.length})</h2>
          </div>

          {caricamento ? (
            <p>Caricamento movimenti...</p>
          ) : movimenti.length === 0 ? (
            <div className="lp-book-card" style={{ borderStyle: 'dashed', color: 'var(--muted)' }}>
              Nessun movimento Pag registrato al momento.
            </div>
          ) : (
            <ul className="lp-book-list">
              {movimenti.map((mov) => {
                const importoNum = Number(mov.importo || 0);
                const isPositivo = importoNum >= 0;
                const statoInfo = ottieniStatoMovimento(mov.stato);
                const isAnnullato = mov.stato === 'DELETED';

                return (
                  <li key={mov.id} className="lp-book-card">
                    <div className="lp-book-meta">
                      <div className="lp-book-title">
                        {mov.descrizione || 'Movimento Pag'}
                      </div>
                      <div className="lp-book-details">
                        {formattaData(mov.creato_il)}
                        {mov.tipo ? ` · ${mov.tipo}` : ''}
                        {' · '}
                        <span style={{ color: statoInfo.color, fontWeight: 600 }}>
                          {statoInfo.label}
                        </span>
                      </div>
                    </div>

                    <div className="lp-book-actions">
                      <strong
                        style={{
                          fontSize: 15,
                          color: isAnnullato
                            ? 'var(--muted)'
                            : isPositivo
                              ? 'var(--status-available)'
                              : 'var(--status-booked)',
                          textDecoration: isAnnullato ? 'line-through' : 'none',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formattaImportoPag(importoNum)}
                      </strong>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
