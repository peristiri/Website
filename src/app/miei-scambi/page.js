'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';

const BADGE_STATO = {
  WIP: { testo: 'In attesa di risposta', colore: '#f59e0b' },
  ACCEPTED: { testo: 'Accettato · Pronti allo scambio', colore: '#10b981' },
  COMPLETED: { testo: 'Completato', colore: '#6b7280' },
  CANCELLED: { testo: 'Annullato', colore: '#ef4444' },
};

export default function MieiScambiPage() {
  const router = useRouter();
  const [utente, setUtente] = useState(null);
  const [tab, setTab] = useState('ricevute'); // 'ricevute' | 'inviate'
  const [scambi, setScambi] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [azioneInCorsoId, setAzioneInCorsoId] = useState(null);
  const [errore, setErrore] = useState('');
  const [messaggio, setMessaggio] = useState('');

  const caricaScambi = useCallback(async (userId) => {
    setErrore('');
    const { data, error } = await supabase
      .from('scambi')
      .select(`
        id,
        stato,
        created_at,
        richiedente_id,
        proprietario_id,
        libro:libreria_utente (
          id,
          titolo,
          autore
        )
      `)
      .or(`richiedente_id.eq.${userId},proprietario_id.eq.${userId}`)
      .order('created_at', { ascending: false });

    if (error) {
      setErrore('Errore nel caricamento degli scambi: ' + error.message);
    } else {
      setScambi(data || []);
    }
    setCaricamento(false);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.replace('/accedi');
        return;
      }
      setUtente(session.user);
      caricaScambi(session.user.id);
    });
  }, [router, caricaScambi]);

  async function eseguiRpc(nomeRpc, scambioId, msgSuccesso) {
    setErrore('');
    setMessaggio('');
    setAzioneInCorsoId(scambioId);

    const { error } = await supabase.rpc(nomeRpc, { p_scambio_id: scambioId });

    if (error) {
      setErrore(error.message || 'Operazione non riuscita.');
    } else {
      setMessaggio(msgSuccesso);
      if (utente) await caricaScambi(utente.id);
    }
    setAzioneInCorsoId(null);
  }

  const ricevuti = scambi.filter((s) => utente && s.proprietario_id === utente.id);
  const inviati = scambi.filter((s) => utente && s.richiedente_id === utente.id);
  const listaCorrente = tab === 'ricevute' ? ricevuti : inviati;

  if (caricamento) {
    return (
      <div className="card">
        <p className="subtitle" style={{ marginBottom: 0 }}>Caricamento scambi...</p>
      </div>
    );
  }

  return (
    <div className="lp-page">
      <header className="lp-header">
        <h1 className="title">I miei scambi</h1>
        <p className="subtitle">
          Gestisci le richieste ricevute per i tuoi libri e quelle che hai inviato.
        </p>
      </header>

      {errore && <div className="alert-error">{errore}</div>}
      {messaggio && <div className="alert-success">{messaggio}</div>}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <button
          type="button"
          className={tab === 'ricevute' ? 'btn-primary' : 'btn-link'}
          style={{ width: 'auto' }}
          onClick={() => setTab('ricevute')}
        >
          Richieste ricevute ({ricevuti.length})
        </button>
        <button
          type="button"
          className={tab === 'inviate' ? 'btn-primary' : 'btn-link'}
          style={{ width: 'auto' }}
          onClick={() => setTab('inviate')}
        >
          Richieste inviate ({inviati.length})
        </button>
      </div>

      {/* Lista scambi */}
      {listaCorrente.length === 0 ? (
        <div className="card">
          <p className="subtitle" style={{ marginBottom: 0 }}>
            {tab === 'ricevute'
              ? 'Non hai ancora ricevuto richieste per i tuoi libri.'
              : 'Non hai ancora richiesto nessuno scambio.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '14px' }}>
          {listaCorrente.map((scambio) => {
            const badge = BADGE_STATO[scambio.stato] || { testo: scambio.stato, colore: '#6b7280' };
            const isAttivo = scambio.stato === 'WIP' || scambio.stato === 'ACCEPTED';
            const occupato = azioneInCorsoId === scambio.id;

            return (
              <div key={scambio.id} className="card" style={{ padding: '18px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={{ margin: '0 0 4px 0' }}>
                      {scambio.libro?.titolo || 'Libro non disponibile'}
                    </h3>
                    {scambio.libro?.autore && (
                      <p style={{ margin: 0, fontSize: '14px', color: 'var(--muted)' }}>
                        {scambio.libro.autore}
                      </p>
                    )}
                  </div>

                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      padding: '4px 10px',
                      borderRadius: '999px',
                      border: `1px solid ${badge.colore}`,
                      color: badge.colore,
                    }}
                  >
                    {badge.testo}
                  </span>
                </div>

                {scambio.stato === 'ACCEPTED' && (
                  <p style={{ fontSize: '13px', marginTop: '12px', marginBottom: 0, color: '#10b981' }}>
                    Scambio accettato: accordatevi per la consegna fisica del volume e poi segnate lo scambio come completato.
                  </p>
                )}

                {isAttivo && (
                  <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
                    {/* Se sono il proprietario e lo scambio è WIP -> posso Accettare */}
                    {tab === 'ricevute' && scambio.stato === 'WIP' && (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ width: 'auto' }}
                        disabled={occupato}
                        onClick={() =>
                          eseguiRpc(
                            'accetta_scambio',
                            scambio.id,
                            'Scambio accettato! Ora potete organizzarvi per la consegna.'
                          )
                        }
                      >
                        {occupato ? 'Attendere...' : 'Accetta scambio'}
                      </button>
                    )}

                    {/* Quando è ACCEPTED -> si può segnare come Completato */}
                    {scambio.stato === 'ACCEPTED' && (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ width: 'auto' }}
                        disabled={occupato}
                        onClick={() =>
                          eseguiRpc(
                            'completa_scambio',
                            scambio.id,
                            'Scambio completato! Il Pag è stato trasferito.'
                          )
                        }
                      >
                        {occupato ? 'Attendere...' : 'Segna come completato'}
                      </button>
                    )}

                    {/* Entrambi possono sempre annullare finché è WIP o ACCEPTED */}
                    <button
                      type="button"
                      className="btn-link"
                      style={{ color: '#ef4444' }}
                      disabled={occupato}
                      onClick={() =>
                        eseguiRpc(
                          'annulla_scambio',
                          scambio.id,
                          'Scambio annullato. Il libro è tornato disponibile.'
                        )
                      }
                    >
                      Annulla scambio
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
