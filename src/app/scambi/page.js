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
  const [annunci, setAnnunci] = useState([]);
  const [caricamento, setCaricamento] = useState(false);
  const [errore, setErrore] = useState('');

  const [testoRicerca, setTestoRicerca] = useState('');
  const [genereSelezionato, setGenereSelezionato] = useState('Tutti i generi');
  const [linguaFiltro, setLinguaFiltro] = useState('');
  const [soloAltriUtenti, setSoloAltriUtenti] = useState(false);

  const caricaBacheca = useCallback(async () => {
    setCaricamento(true);
    setErrore('');
    try {
      const { data: righe, error } = await supabase
        .from('libreria_utente')
        .select(`
          id,
          utente_id,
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
        .eq('disponibile', true)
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
    supabase.auth.getSession().then(({ data: { session } }) => {
      const uid = session?.user?.id || null;
      setUtenteId(uid);
      setControlloAuth(false);
      if (uid) {
        caricaBacheca();
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user?.id || null;
      setUtenteId(uid);
      if (uid) {
        caricaBacheca();
      } else {
        setAnnunci([]);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [caricaBacheca]);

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

  if (controlloAuth) {
    return (
      <div className="lp-page">
        <p>Caricamento...</p>
      </div>
    );
  }

  if (!utenteId) {
    return (
      <div className="lp-page">
        <header className="lp-header">
          <h1>Bacheca Scambi</h1>
          <p>Esplora i libri disponibili nella community e filtra per titolo, autore, genere o lingua.</p>
        </header>

        <div className="card" style={{ padding: 24 }}>
          <p className="subtitle" style={{ marginBottom: 16 }}>
            Effettua l&apos;accesso per visualizzare la Bacheca Scambi.
          </p>
          <Link href="/accedi" className="btn-primary" style={{ width: 'auto' }}>
            Accedi
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="lp-page">
      <header className="lp-header">
        <h1>Bacheca Scambi</h1>
        <p>Esplora i libri disponibili nella community e filtra per titolo, autore, genere o lingua.</p>
      </header>

      {errore && <div className="alert-error">{errore}</div>}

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
            <h2>Libri disponibili ({annunciFiltrati.length})</h2>
            <span className="lp-legend-item" style={{ fontSize: 13, color: 'var(--muted)' }}>
              <span className="lp-dot lp-dot--available" />
              Disponibile per lo scambio
            </span>
          </div>

          {caricamento ? (
            <p>Caricamento bacheca...</p>
          ) : annunciFiltrati.length === 0 ? (
            <div className="lp-book-card" style={{ borderStyle: 'dashed', color: 'var(--muted)' }}>
              Nessun libro disponibile corrisponde ai filtri selezionati.
            </div>
          ) : (
            <ul className="lp-book-list">
              {annunciFiltrati.map((riga) => {
                const libro = riga.catalogo_libri;
                const proprietario = riga.nome_proprietario || 'Lettore della community';
                const isMioLibro = Boolean(utenteId && riga.utente_id === utenteId);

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
                      </div>
                      <div className="lp-book-details" style={{ marginTop: 6 }}>
                        Proposto da <strong>{proprietario}</strong>
                        {isMioLibro ? ' (tuo libro)' : ''}
                      </div>
                    </div>

                    <div className="lp-book-actions">
                      <span
                        role="status"
                        aria-label="Disponibile"
                        title="Disponibile"
                        className="lp-dot lp-dot--available"
                      />
                      {!isMioLibro && (
                        <button
                          type="button"
                          disabled
                          title="Funzionalità di richiesta scambio in arrivo"
                          className="btn-compact"
                          style={{ opacity: 0.7 }}
                        >
                          Richiedi scambio
                        </button>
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
