'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

const GENERI = [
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

const FORM_VUOTO = {
  titolo: '',
  autore: '',
  genere: 'Vario',
  lingua: '',
  editore: '',
  pagine: '',
  formato: '',
};

export default function LibreriaPage() {
  const [utente, setUtente] = useState(null);
  const [controlloAuth, setControlloAuth] = useState(true);

  const [libri, setLibri] = useState([]);
  const [caricamentoLista, setCaricamentoLista] = useState(false);
  const [storicoAperto, setStoricoAperto] = useState(false);

  const [isbnInput, setIsbnInput] = useState('');
  const [senzaIsbn, setSenzaIsbn] = useState(false);
  const [ricercaInCorso, setRicercaInCorso] = useState(false);
  const [esitoApi, setEsitoApi] = useState(null);
  const [schedaSelezionata, setSchedaSelezionata] = useState(null);
  const [modificatoManualmente, setModificatoManualmente] = useState(false);

  const [form, setForm] = useState(FORM_VUOTO);

  const [salvataggioInCorso, setSalvataggioInCorso] = useState(false);
  const [errore, setErrore] = useState('');
  const [messaggio, setMessaggio] = useState('');

  const caricaLibreria = useCallback(async (userId) => {
    if (!userId) return;
    setCaricamentoLista(true);
    try {
      const { data, error } = await supabase
        .from('libreria_utente')
        .select(`
          id,
          disponibile,
          data_aggiunta,
          catalogo_libri (
            id,
            isbn,
            origine,
            titolo,
            autore,
            genere,
            lingua,
            editore,
            pagine,
            formato
          )
        `)
        .eq('utente_id', userId)
        .order('data_aggiunta', { ascending: false });

      if (error) throw error;
      setLibri(data || []);
    } catch (err) {
      setErrore(err.message || 'Impossibile caricare la tua Libreria Personale.');
    } finally {
      setCaricamentoLista(false);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const user = session?.user || null;
      setUtente(user);
      setControlloAuth(false);
      if (user) {
        caricaLibreria(user.id);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user || null;
      setUtente(user);
      if (user) {
        caricaLibreria(user.id);
      } else {
        setLibri([]);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [caricaLibreria]);

  function applicaSchedaAlForm(scheda, segnaComeModificato = false) {
    setSchedaSelezionata(scheda);
    setModificatoManualmente(segnaComeModificato);
    setForm({
      titolo: scheda?.titolo || '',
      autore: scheda?.autore || '',
      genere: GENERI.includes(scheda?.genere) ? scheda.genere : 'Vario',
      lingua: scheda?.lingua || '',
      editore: scheda?.editore || '',
      pagine: scheda?.pagine ? String(scheda.pagine) : '',
      formato: scheda?.formato || '',
    });
  }

  async function gestisciCercaIsbn(e) {
    e.preventDefault();
    setErrore('');
    setMessaggio('');
    setEsitoApi(null);

    if (!isbnInput.trim()) {
      setErrore('Inserisci un codice ISBN oppure spunta "Libro senza ISBN".');
      return;
    }

    setRicercaInCorso(true);
    try {
      const res = await fetch(`/api/isbn?isbn=${encodeURIComponent(isbnInput.trim())}`);
      const dati = await res.json();
      if (!res.ok) {
        setErrore(dati.errore || 'Errore nella ricerca ISBN.');
        return;
      }

      setEsitoApi(dati);
      if (dati.schedaApi) {
        applicaSchedaAlForm(dati.schedaApi, false);
        setMessaggio(
          dati.schedaApi.id
            ? 'Trovata scheda ufficiale (API) già presente nel catalogo generale.'
            : 'Dati recuperati dalle API: controlla genere e campi, poi conferma.'
        );
      } else {
        setSchedaSelezionata(null);
        setModificatoManualmente(true);
        setForm(FORM_VUOTO);
        setMessaggio('Nessuna scheda API trovata per questo ISBN: puoi compilarla manualmente.');
      }
    } catch (_err) {
      setErrore('Errore di rete durante la ricerca ISBN.');
    } finally {
      setRicercaInCorso(false);
    }
  }

  function gestisciCambioCampo(campo, valore) {
    setForm((prev) => ({ ...prev, [campo]: valore }));
    setModificatoManualmente(true);
  }

  async function gestisciAggiungiALibreria(e) {
    e.preventDefault();
    setErrore('');
    setMessaggio('');

    if (!utente) {
      setErrore('Devi essere autenticato per aggiungere libri alla tua Libreria Personale.');
      return;
    }

    const titoloPulito = form.titolo.trim();
    const autorePulito = form.autore.trim();
    const genereScelto = GENERI.includes(form.genere) ? form.genere : 'Vario';
    const linguaPulita = form.lingua.trim();
    const editorePulito = form.editore.trim();

    if (!titoloPulito || !autorePulito || !genereScelto || !linguaPulita || !editorePulito) {
      setErrore('Compila tutti i campi obbligatori: Titolo, Autore, Genere, Lingua ed Editore.');
      return;
    }

    const pagineNum = form.pagine.trim() ? Number(form.pagine.trim()) : null;
    if (form.pagine.trim() && (!Number.isInteger(pagineNum) || pagineNum <= 0)) {
      setErrore('Il numero di pagine deve essere un intero positivo.');
      return;
    }

    const isbnNormalizzato = senzaIsbn
      ? null
      : (esitoApi?.isbn || isbnInput.replace(/[^0-9Xx]/g, '').toUpperCase() || null);

    setSalvataggioInCorso(true);
    try {
      let catalogoLibroId = null;

      const schedaOriginaleIntatta =
        schedaSelezionata?.id &&
        !modificatoManualmente &&
        (schedaSelezionata.titolo || '') === titoloPulito &&
        (schedaSelezionata.autore || '') === autorePulito &&
        (schedaSelezionata.genere || 'Vario') === genereScelto &&
        (schedaSelezionata.lingua || '') === linguaPulita &&
        (schedaSelezionata.editore || '') === editorePulito &&
        (schedaSelezionata.pagine || null) === pagineNum &&
        (schedaSelezionata.formato || '') === form.formato.trim();

      if (schedaOriginaleIntatta) {
        catalogoLibroId = schedaSelezionata.id;
      } else {
        const isApiNonModificata =
          !senzaIsbn &&
          !modificatoManualmente &&
          schedaSelezionata?.origine === 'api';

        const { data: nuovaScheda, error: errCatalogo } = await supabase
          .from('catalogo_libri')
          .insert({
            isbn: isbnNormalizzato,
            origine: isApiNonModificata ? 'api' : 'manual',
            titolo: titoloPulito,
            autore: autorePulito,
            genere: genereScelto,
            lingua: linguaPulita,
            editore: editorePulito,
            pagine: pagineNum,
            formato: form.formato.trim() || null,
          })
          .select('id')
          .single();

        if (errCatalogo) throw errCatalogo;
        catalogoLibroId = nuovaScheda.id;
      }

      const { error: errLibreria } = await supabase
        .from('libreria_utente')
        .insert({
          utente_id: utente.id,
          catalogo_libro_id: catalogoLibroId,
          disponibile: true,
        });

      if (errLibreria) {
        if (errLibreria.code === '23505') {
          throw new Error('Questo libro è già presente nella tua Libreria Personale.');
        }
        throw errLibreria;
      }

      setMessaggio('Libro aggiunto alla tua Libreria Personale!');
      setForm(FORM_VUOTO);
      setEsitoApi(null);
      setSchedaSelezionata(null);
      setModificatoManualmente(false);
      setIsbnInput('');
      await caricaLibreria(utente.id);
    } catch (err) {
      setErrore(err.message || 'Errore durante il salvataggio.');
    } finally {
      setSalvataggioInCorso(false);
    }
  }

  async function gestisciElimina(rigaId) {
    if (!utente) return;
    setErrore('');
    setMessaggio('');

    try {
      const { error } = await supabase
        .from('libreria_utente')
        .delete()
        .eq('id', rigaId)
        .eq('utente_id', utente.id);

      if (error) throw error;
      setLibri((prev) => prev.filter((item) => item.id !== rigaId));
      setMessaggio('Libro rimosso dalla tua Libreria Personale.');
    } catch (err) {
      setErrore(err.message || 'Errore durante la rimozione.');
    }
  }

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
          <h1>Libreria Personale</h1>
          <p>Gestisci i libri che metti a disposizione per lo scambio e monitora quelli già prenotati.</p>
        </header>

        <div className="card" style={{ padding: 24 }}>
          <p className="subtitle" style={{ marginBottom: 16 }}>
            Effettua l&apos;accesso per visualizzare e gestire la tua Libreria Personale.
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
        <h1>Libreria Personale</h1>
        <p>Gestisci i libri che metti a disposizione per lo scambio e monitora quelli già prenotati.</p>
      </header>

      <div className="lp-grid">
        <section className="lp-form-panel">
          <h2>Aggiungi un libro</h2>

          <label className="lp-legend-item" style={{ marginBottom: 14, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={senzaIsbn}
              onChange={(e) => {
                setSenzaIsbn(e.target.checked);
                setEsitoApi(null);
                setSchedaSelezionata(null);
                setModificatoManualmente(true);
              }}
            />
            Libro senza codice ISBN
          </label>

          {!senzaIsbn && (
            <form
              onSubmit={gestisciCercaIsbn}
              style={{ display: 'flex', gap: 8, marginBottom: 14, minWidth: 0 }}
            >
              <input
                type="text"
                value={isbnInput}
                onChange={(e) => setIsbnInput(e.target.value)}
                placeholder="ISBN-10 o ISBN-13"
                className="field-input"
              />
              <button type="submit" disabled={ricercaInCorso} className="btn-compact">
                {ricercaInCorso ? '...' : 'Cerca'}
              </button>
            </form>
          )}

          {esitoApi?.variantiManuali?.length > 0 && (
            <div className="info-box" style={{ marginBottom: 14 }}>
              <strong>Varianti manuali per questo ISBN:</strong>
              <ul style={{ margin: '8px 0', paddingLeft: 18 }}>
                {esitoApi.variantiManuali.map((v) => (
                  <li key={v.id} style={{ marginBottom: 6 }}>
                    <span>
                      {v.titolo} — {v.autore} ({v.editore}, {v.lingua})
                    </span>{' '}
                    <button
                      type="button"
                      onClick={() => applicaSchedaAlForm(v, false)}
                      className="btn-compact"
                      style={{ padding: '3px 8px', marginLeft: 4 }}
                    >
                      Usa
                    </button>
                  </li>
                ))}
              </ul>
              {esitoApi.schedaApi && (
                <button
                  type="button"
                  onClick={() => applicaSchedaAlForm(esitoApi.schedaApi, false)}
                  className="btn-compact"
                  style={{ padding: '4px 9px' }}
                >
                  Usa scheda API
                </button>
              )}
            </div>
          )}

          <form onSubmit={gestisciAggiungiALibreria} className="lp-form-stack">
            <input
              type="text"
              placeholder="Titolo *"
              value={form.titolo}
              onChange={(e) => gestisciCambioCampo('titolo', e.target.value)}
              required
              className="field-input"
            />
            <input
              type="text"
              placeholder="Autore *"
              value={form.autore}
              onChange={(e) => gestisciCambioCampo('autore', e.target.value)}
              required
              className="field-input"
            />
            <select
              aria-label="Genere *"
              value={form.genere}
              onChange={(e) => gestisciCambioCampo('genere', e.target.value)}
              required
              className="field-input"
            >
              {GENERI.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <div className="lp-form-row-2">
              <input
                type="text"
                placeholder="Lingua *"
                value={form.lingua}
                onChange={(e) => gestisciCambioCampo('lingua', e.target.value)}
                required
                className="field-input"
              />
              <input
                type="text"
                placeholder="Editore *"
                value={form.editore}
                onChange={(e) => gestisciCambioCampo('editore', e.target.value)}
                required
                className="field-input"
              />
            </div>

            <div className="lp-form-row-2">
              <input
                type="number"
                min="1"
                placeholder="Pagine"
                value={form.pagine}
                onChange={(e) => gestisciCambioCampo('pagine', e.target.value)}
                className="field-input"
              />
              <input
                type="text"
                placeholder="Formato"
                value={form.formato}
                onChange={(e) => gestisciCambioCampo('formato', e.target.value)}
                className="field-input"
              />
            </div>

            <button
              type="submit"
              disabled={salvataggioInCorso}
              className="btn-primary"
              style={{ marginTop: 4 }}
            >
              {salvataggioInCorso ? 'Salvo...' : 'Aggiungi alla Libreria'}
            </button>
          </form>

          {messaggio && (
            <div className="alert-success" style={{ marginTop: 12, marginBottom: 0 }}>
              {messaggio}
            </div>
          )}
          {errore && (
            <div className="alert-error" style={{ marginTop: 12, marginBottom: 0 }}>
              {errore}
            </div>
          )}
        </section>

        <div className="lp-content-col">
          <section>
            <div className="lp-section-head">
              <h2>Libri in scambio ({libri.length})</h2>
              <div className="lp-legend">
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

            {caricamentoLista ? (
              <p>Caricamento libri...</p>
            ) : libri.length === 0 ? (
              <div className="lp-book-card" style={{ borderStyle: 'dashed', color: 'var(--muted)' }}>
                Non hai ancora alcun libro nella tua Libreria Personale. Aggiungine uno dal pannello a fianco.
              </div>
            ) : (
              <ul className="lp-book-list">
                {libri.map((riga) => {
                  const libro = riga.catalogo_libri;
                  const disponibile = riga.disponibile !== false;
                  const statoLabel = disponibile ? 'Disponibile' : 'Prenotato';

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
                          {libro?.isbn ? ` · ISBN ${libro.isbn}` : ' · Senza ISBN'}
                        </div>
                      </div>

                      <div className="lp-book-actions">
                        <span
                          role="status"
                          aria-label={statoLabel}
                          title={statoLabel}
                          className={`lp-dot ${disponibile ? 'lp-dot--available' : 'lp-dot--booked'}`}
                        />
                        <button
                          type="button"
                          onClick={() => gestisciElimina(riga.id)}
                          className="btn-compact"
                        >
                          Elimina
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="lp-history-box">
            <button
              type="button"
              onClick={() => setStoricoAperto((prev) => !prev)}
              aria-expanded={storicoAperto}
              className="lp-history-toggle"
            >
              <span>Storico scambi conclusi (0)</span>
              <span aria-hidden="true" style={{ fontSize: 13, color: 'var(--muted)' }}>
                {storicoAperto ? '▲ Chiudi' : '▼ Espandi'}
              </span>
            </button>

            {storicoAperto && (
              <div className="lp-history-body">
                <p style={{ margin: 0 }}>
                  Nessuno scambio concluso al momento. Qui compariranno i libri che hai già scambiato.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
