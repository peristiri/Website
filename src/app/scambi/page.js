'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

const GENERI = [
  'Tutti i generi',
  'Narrativa',
  'Fantasy',
  'Fantascienza',
  'Giallo / Thriller',
  'Horror',
  'Romanzo / Rosa',
  'Avventura',
  'Storico',
  'Saggistica',
  'Biografia',
  'Fumetti / Manga',
  'Poesia / Teatro',
  'Ragazzi / Young Adult',
  'Vario',
];

export default function ScambiPage() {
  const [utenteId, setUtenteId] = useState(null);
  const [controlloAuth, setControlloAuth] = useState(true);
  const [pagDisponibili, setPagDisponibili] = useState(0);
  const [annunci, setAnnunci] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [richiestaInCorsoId, setRichiestaInCorsoId] = useState(null);
  const [errore, setErrore] = useState('');
  const [messaggio, setMessaggio] = useState('');

  const [testoRicerca, setTestoRicerca] = useState('');
  const [genereSelezionato, setGenereSelezionato] = useState('Tutti i generi');
  const [linguaFiltro, setLinguaFiltro] = useState('');
  const [soloAltriUtenti, setSoloAltriUtenti] = useState(false);

  const isOspite = !controlloAuth && !utenteId;

  const caricaPagUtente = useCallback(async (uid) => {
    if (!uid) {
      setPagDisponibili(0);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('portafogli')
        .select('saldo_pag, pag_bloccati')
        .eq('utente_id', uid)
        .maybeSingle();

      if (error) throw error;

      const saldo = Number(data?.saldo_pag ?? 0);
      const bloccati = Number(data?.pag_bloccati ?? 0);
      setPagDisponibili(Math.max(0, saldo - bloccati));
    } catch (_err) {
      setPagDisponibili(0);
    }
  }, []);

  const caricaBachecaPubblica = useCallback(async () => {
    setCaricamento(true);
    setErrore('');
    try {
      const { data, error } = await supabase.rpc('get_bacheca_pubblica');
      if (error) throw error;

      const normalizzati = (data || []).map((riga) => ({
        id: riga.id,
        utente_id: null,
        condizioni: riga.condizioni || null,
        disponibile: riga.disponibile !== false,
        data_aggiunta: riga.data_aggiunta,
        nome_proprietario: null,
        catalogo_libri: {
          id: riga.catalogo_libro_id,
          isbn: riga.isbn,
          titolo: riga.titolo,
          autore: riga.autore,
          genere: riga.genere,
          lingua: riga.lingua,
          editore: riga.editore,
          pagine: riga.pagine,
          formato: riga.formato,
        },
      }));

      setAnnunci(normalizzati);
    } catch (err) {
      setErrore(err.message || 'Impossibile caricare la Bacheca Scambi.');
    } finally {
      setCaricamento(false);
    }
  }, []);

  const caricaBachecaAutenticata = useCallback(async () => {
    setCaricamento(true);
    setErrore('');
    try {
      const { data: righe, error } = await supabase
        .from('libreria_utente')
        .select(`
          id,
          utente_id,
          condizioni,
          disponibile,
          data_aggiunta,
          catalogo_libri (
            id,
            isbn,
            titolo,
            autore,
            genere,
            lingua,
            editore,
            pagine,
            formato
          )
        `)
        .order('data_aggiunta', { ascending: false });

      if (error) throw error;

      const listaRighe = righe || [];
      const userIds = [...new Set(listaRighe.map((r) => r.utente_id).filter(Boolean))];

      let mappaProfili = {};
      if (userIds.length > 0) {
        const { data: profiliData, error: errProfili } = await supabase
          .from('profili')
          .select('id, nome_utente')
          .in('id', userIds);

        if (errProfili) throw errProfili;

        mappaProfili = (profiliData || []).reduce((acc, p) => {
          acc[p.id] = p.nome_utente;
          return acc;
        }, {});
      }

      const arricchiti = listaRighe.map((riga) => ({
        ...riga,
        nome_proprietario: mappaProfili[riga.utente_id] || 'Lettore della community',
      }));

      setAnnunci(arricchiti);
    } catch (err) {
      setErrore(err.message || 'Impossibile caricare la Bacheca Scambi.');
    } finally {
      setCaricamento(false);
    }
  }, []);

  useEffect(() => {
    let attivo = true;

    async function sincronizzaSessione(session) {
      if (!attivo) return;
      const uid = session?.user?.id || null;
      setUtenteId(uid);
      setControlloAuth(false);

      if (uid) {
        await Promise.all([caricaPagUtente(uid), caricaBachecaAutenticata()]);
      } else {
        setPagDisponibili(0);
        setSoloAltriUtenti(false);
        await caricaBachecaPubblica();
      }
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      sincronizzaSessione(session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      sincronizzaSessione(session);
    });

    return () => {
      attivo = false;
      listener.subscription.unsubscribe();
    };
  }, [caricaBachecaAutenticata, caricaBachecaPubblica, caricaPagUtente]);

  async function gestisciRichiediScambio(riga) {
    if (!utenteId || !riga?.id) return;

    setErrore('');
    setMessaggio('');

    if (riga.disponibile === false) {
      setErrore('Questo libro è già prenotato.');
      return;
    }

    if (pagDisponibili < 1) {
      setErrore('Non hai Pag disponibili per richiedere questo scambio.');
      return;
    }

    setRichiestaInCorsoId(riga.id);
    try {
      const { error } = await supabase.rpc('richiedi_scambio', {
        p_libreria_utente_id: riga.id,
      });

      if (error) throw error;

      setMessaggio(
        `Scambio richiesto per "${riga.catalogo_libri?.titolo || 'il libro'}": 1 Pag bloccato in stato WIP e libro segnato come prenotato.`
      );

      await Promise.all([caricaBachecaAutenticata(), caricaPagUtente(utenteId)]);
    } catch (err) {
      setErrore(err.message || 'Impossibile inviare la richiesta di scambio.');
    } finally {
      setRichiestaInCorsoId(null);
    }
  }

  const annunciFiltrati = useMemo(() => {
    const query = testoRicerca.trim().toLowerCase();
    const linguaQuery = linguaFiltro.trim().toLowerCase();

    return annunci.filter((riga) => {
      if (soloAltriUtenti && utenteId && riga.utente_id === utenteId) {
        return false;
      }

      const libro = riga.catalogo_libri;
      if (!libro) return false;

      if (
        genereSelezionato !== 'Tutti i generi' &&
        (libro.genere || 'Vario') !== genereSelezionato
      ) {
        return false;
      }

      if (linguaQuery && !(libro.lingua || '').toLowerCase().includes(linguaQuery)) {
        return false;
      }

      if (query) {
        const titolo = (libro.titolo || '').toLowerCase();
        const autore = (libro.autore || '').toLowerCase();
        const editore = (libro.editore || '').toLowerCase();
        const isbn = (libro.isbn || '').toLowerCase();
        const matches =
          titolo.includes(query) ||
          autore.includes(query) ||
          editore.includes(query) ||
          isbn.includes(query);
        if (!matches) return false;
      }

      return true;
    });
  }, [annunci, testoRicerca, genereSelezionato, linguaFiltro, soloAltriUtenti, utenteId]);

  function resetFiltri() {
    setTestoRicerca('');
    setGenereSelezionato('Tutti i generi');
    setLinguaFiltro('');
    setSoloAltriUtenti(false);
  }

  return (
    <div className="lp-page">
      <header className="lp-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0 }}>Bacheca Scambi</h1>
          {isOspite && (
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: 999,
                border: '1px solid var(--border, #d1d5db)',
                color: 'var(--muted)',
              }}
            >
              Catalogo in anteprima
            </span>
          )}
        </div>

        <p>
          {isOspite ? (
            <>
              Esplora i libri disponibili in bacheca.{' '}
              <Link href="/accedi" style={{ fontWeight: 600 }}>
                Accedi
              </Link>{' '}
              per vedere i lettori e richiedere uno scambio.
            </>
          ) : (
            <>
              Esplora i libri disponibili nella community e filtra per titolo, autore, genere o lingua ·{' '}
              <strong>Pag disponibili: {pagDisponibili}</strong>
            </>
          )}
        </p>
      </header>

      {messaggio && <div className="alert-success">{messaggio}</div>}
      {errore && <div className="alert-error">{errore}</div>}

      {!controlloAuth && utenteId && !errore && pagDisponibili < 1 && (
        <div
          role="status"
          className="info-box"
          style={{
            marginBottom: 16,
            borderColor: 'var(--status-booked)',
          }}
        >
          <strong>Nessun Pag disponibile per nuove richieste:</strong> hai 0 Pag disponibili. Per
          richiedere un libro serve almeno 1 Pag libero (non bloccato in scambi in corso).
        </div>
      )}

      <div className="lp-grid">
        <aside className="lp-form-panel" aria-label="Filtri di ricerca">
          <h2>Filtra libri</h2>

          <div className="lp-form-stack">
            <div>
              <label htmlFor="ricerca-libro" className="label">
                Titolo, autore, editore o ISBN
              </label>
              <input
                id="ricerca-libro"
                type="text"
                value={testoRicerca}
                onChange={(e) => setTestoRicerca(e.target.value)}
                placeholder="Es. Calvino, Fantascienza..."
                className="field-input"
              />
            </div>

            <div>
              <label htmlFor="filtro-genere" className="label">
                Genere
              </label>
              <select
                id="filtro-genere"
                value={genereSelezionato}
                onChange={(e) => setGenereSelezionato(e.target.value)}
                className="field-input"
              >
                {GENERI.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filtro-lingua" className="label">
                Lingua
              </label>
              <input
                id="filtro-lingua"
                type="text"
                value={linguaFiltro}
                onChange={(e) => setLinguaFiltro(e.target.value)}
                placeholder="Es. Italiano, Inglese"
                className="field-input"
              />
            </div>

            {utenteId && (
              <label className="lp-legend-item" style={{ marginTop: 4, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={soloAltriUtenti}
                  onChange={(e) => setSoloAltriUtenti(e.target.checked)}
                />
                Escludi i miei libri
              </label>
            )}

            <button
              type="button"
              onClick={resetFiltri}
              className="btn-compact"
              style={{ width: '100%', marginTop: 6 }}
            >
              Reimposta filtri
            </button>
          </div>
        </aside>

        <section className="lp-content-col" style={{ gap: 14 }}>
          <div className="lp-section-head">
            <h2>Libri in bacheca ({annunciFiltrati.length})</h2>
            <div className="lp-legend" style={{ fontSize: 13, color: 'var(--muted)' }}>
              <span className="lp-legend-item">
                <span className="lp-dot lp-dot--available" />
                Disponibile
              </span>
              <span className="lp-legend-item">
                <span className="lp-dot lp-dot--booked" />
                Prenotato
              </span>
            </div>
          </div>

          {caricamento ? (
            <p>Caricamento bacheca...</p>
          ) : annunciFiltrati.length === 0 ? (
            <div className="lp-book-card" style={{ borderStyle: 'dashed', color: 'var(--muted)' }}>
              Nessun libro corrisponde ai filtri selezionati.
            </div>
          ) : (
            <ul className="lp-book-list">
              {annunciFiltrati.map((riga) => {
                const libro = riga.catalogo_libri;
                const disponibile = riga.disponibile !== false;
                const statoLabel = disponibile ? 'Disponibile' : 'Prenotato';
                const proprietario = riga.nome_proprietario || 'Lettore della community';
                const isMioLibro = Boolean(utenteId && riga.utente_id === utenteId);
                const inCorso = richiestaInCorsoId === riga.id;
                const senzaPag = pagDisponibili < 1;

                let titoloBottone = 'Richiedi scambio';
                if (!disponibile) {
                  titoloBottone = 'Libro già prenotato';
                } else if (senzaPag) {
                  titoloBottone = 'Serve almeno 1 Pag disponibile per richiedere uno scambio';
                }

                return (
                  <li key={riga.id} className="lp-book-card">
                    <div className="lp-book-meta">
                      <div className="lp-book-title">{libro?.titolo}</div>
                      <div className="lp-book-sub">
                        {libro?.autore} · <strong>{libro?.genere || 'Vario'}</strong>
                      </div>
                      <div className="lp-book-details">
                        {libro?.editore} · {libro?.lingua}
                        {libro?.pagine ? ` · ${libro.pagine} pp.` : ''}
                        {libro?.formato ? ` · ${libro.formato}` : ''}
                        {riga.condizioni ? ` · Condizioni: ${riga.condizioni}` : ''}
                      </div>

                      {!isOspite && (
                        <div className="lp-book-details" style={{ marginTop: 6 }}>
                          Proposto da <strong>{proprietario}</strong>
                          {isMioLibro ? ' (tuo libro)' : ''}
                        </div>
                      )}
                    </div>

                    <div className="lp-book-actions">
                      <span
                        role="status"
                        aria-label={statoLabel}
                        title={statoLabel}
                        className={`lp-dot ${disponibile ? 'lp-dot--available' : 'lp-dot--booked'}`}
                      />

                      {isOspite ? (
                        <Link
                          href="/accedi"
                          className="btn-compact"
                          style={{ whiteSpace: 'nowrap' }}
                        >
                          Accedi per richiedere
                        </Link>
                      ) : isMioLibro ? (
                        <span
                          style={{
                            fontSize: 11,
                            color: 'var(--status-booked)',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Tuo libro (non richiedibile)
                        </span>
                      ) : (
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'flex-end',
                            gap: 4,
                          }}
                        >
                          <button
                            type="button"
                            disabled={!disponibile || senzaPag || inCorso}
                            onClick={() => gestisciRichiediScambio(riga)}
                            title={titoloBottone}
                            className="btn-compact"
                            style={{
                              opacity: !disponibile || senzaPag || inCorso ? 0.65 : 1,
                            }}
                          >
                            {inCorso
                              ? 'Invio...'
                              : !disponibile
                                ? 'Prenotato'
                                : 'Richiedi scambio'}
                          </button>
                          {disponibile && senzaPag && (
                            <span
                              style={{
                                fontSize: 11,
                                color: 'var(--status-booked)',
                                fontWeight: 600,
                              }}
                            >
                              Servono 1 Pag disponibili
                            </span>
                          )}
                        </div>
                      )}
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
