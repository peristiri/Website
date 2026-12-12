'use client';

import { useEffect, useState, useCallback } from 'react';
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

const CAMPO_STYLE = {
  width: '100%',
  minWidth: 0,
  boxSizing: 'border-box',
  padding: '0.55rem 0.75rem',
  borderRadius: 6,
  border: '1px solid var(--border, #555)',
  fontSize: '0.95rem',
};

export default function LibreriaPage() {
  const [utente, setUtente] = useState(null);
  const [controlloAuth, setControlloAuth] = useState(true);

  const [libri, setLibri] = useState([]);
  const [caricamentoLista, setCaricamentoLista] = useState(false);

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
      <div style={{ maxWidth: 820, width: '100%', boxSizing: 'border-box', margin: '2rem auto', padding: '0 1rem' }}>
        <p>Caricamento...</p>
      </div>
    );
  }

  if (!utente) {
    return (
      <div style={{ maxWidth: 820, width: '100%', boxSizing: 'border-box', margin: '2rem auto', padding: '0 1rem' }}>
        <h1>Libreria Personale</h1>
        <p>Effettua l&apos;accesso per gestire i libri disponibili allo scambio.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 820, width: '100%', minWidth: 0, boxSizing: 'border-box', margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Libreria Personale</h1>
      <p>Gestisci i libri che metti a disposizione per lo scambio.</p>

      <section
        style={{
          width: '100%',
          minWidth: 0,
          boxSizing: 'border-box',
          border: '1px solid var(--border, #ccc)',
          borderRadius: 8,
          padding: '1.25rem',
          marginBottom: '2rem',
        }}
      >
        <h2 style={{ marginTop: 0 }}>Aggiungi un libro</h2>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.9rem' }}>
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
          Libro senza codice ISBN (inserimento manuale)
        </label>

        {!senzaIsbn && (
          <form
            onSubmit={gestisciCercaIsbn}
            style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', minWidth: 0 }}
          >
            <input
              type="text"
              value={isbnInput}
              onChange={(e) => setIsbnInput(e.target.value)}
              placeholder="Inserisci ISBN-10 o ISBN-13"
              style={{ ...CAMPO_STYLE, flex: 1 }}
            />
            <button
              type="submit"
              disabled={ricercaInCorso}
              style={{ padding: '0.55rem 1rem', borderRadius: 6, cursor: 'pointer', flexShrink: 0 }}
            >
              {ricercaInCorso ? 'Cerco...' : 'Cerca ISBN'}
            </button>
          </form>
        )}

        {esitoApi?.variantiManuali?.length > 0 && (
          <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 6, background: 'rgba(128,128,128,0.08)' }}>
            <strong>Varianti manuali già presenti per questo ISBN:</strong>
            <ul style={{ marginTop: '0.5rem' }}>
              {esitoApi.variantiManuali.map((v) => (
                <li key={v.id} style={{ marginBottom: '0.4rem' }}>
                  <span>
                    {v.titolo} — {v.autore} ({v.editore}, {v.lingua})
                  </span>{' '}
                  <button
                    type="button"
                    onClick={() => applicaSchedaAlForm(v, false)}
                    style={{ marginLeft: '0.5rem', cursor: 'pointer' }}
                  >
                    Usa variante
                  </button>
                </li>
              ))}
            </ul>
            {esitoApi.schedaApi && (
              <button
                type="button"
                onClick={() => applicaSchedaAlForm(esitoApi.schedaApi, false)}
                style={{ cursor: 'pointer' }}
              >
                Torna alla scheda API consigliata
              </button>
            )}
          </div>
        )}

        <form onSubmit={gestisciAggiungiALibreria} style={{ display: 'grid', gap: '0.75rem', minWidth: 0 }}>
          <input
            type="text"
            placeholder="Titolo *"
            value={form.titolo}
            onChange={(e) => gestisciCambioCampo('titolo', e.target.value)}
            required
            style={CAMPO_STYLE}
          />
          <input
            type="text"
            placeholder="Autore *"
            value={form.autore}
            onChange={(e) => gestisciCambioCampo('autore', e.target.value)}
            required
            style={CAMPO_STYLE}
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem', minWidth: 0 }}>
            <select
              aria-label="Genere *"
              value={form.genere}
              onChange={(e) => gestisciCambioCampo('genere', e.target.value)}
              required
              style={CAMPO_STYLE}
            >
              {GENERI.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Lingua (es. Italiano) *"
              value={form.lingua}
              onChange={(e) => gestisciCambioCampo('lingua', e.target.value)}
              required
              style={CAMPO_STYLE}
            />
            <input
              type="text"
              placeholder="Editore *"
              value={form.editore}
              onChange={(e) => gestisciCambioCampo('editore', e.target.value)}
              required
              style={CAMPO_STYLE}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', minWidth: 0 }}>
            <input
              type="number"
              min="1"
              placeholder="Pagine (opzionale)"
              value={form.pagine}
              onChange={(e) => gestisciCambioCampo('pagine', e.target.value)}
              style={CAMPO_STYLE}
            />
            <input
              type="text"
              placeholder="Formato / dimensioni (opzionale)"
              value={form.formato}
              onChange={(e) => gestisciCambioCampo('formato', e.target.value)}
              style={CAMPO_STYLE}
            />
          </div>

          <button
            type="submit"
            disabled={salvataggioInCorso}
            style={{ width: '100%', boxSizing: 'border-box', padding: '0.65rem 1rem', borderRadius: 6, cursor: 'pointer' }}
          >
            {salvataggioInCorso ? 'Salvo...' : 'Aggiungi alla Libreria Personale'}
          </button>
        </form>

        {messaggio && <p style={{ color: 'seagreen', marginTop: '0.75rem', marginBottom: 0 }}>{messaggio}</p>}
        {errore && <p style={{ color: 'crimson', marginTop: '0.75rem', marginBottom: 0 }}>{errore}</p>}
      </section>

      <section style={{ minWidth: 0 }}>
        <h2>Libri in scambio ({libri.length})</h2>
        {caricamentoLista ? (
          <p>Caricamento libri...</p>
        ) : libri.length === 0 ? (
          <p>Non hai ancora alcun libro nella tua Libreria Personale.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.75rem' }}>
            {libri.map((riga) => {
              const libro = riga.catalogo_libri;
              return (
                <li
                  key={riga.id}
                  style={{
                    border: '1px solid var(--border, #ccc)',
                    borderRadius: 8,
                    padding: '0.9rem 1rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '1rem',
                    boxSizing: 'border-box',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <strong>{libro?.titolo}</strong> — {libro?.autore}
                    <div style={{ fontSize: '0.875rem', opacity: 0.85, marginTop: '0.25rem' }}>
                      {libro?.genere || 'Vario'} · {libro?.editore} · {libro?.lingua}
                      {libro?.pagine ? ` · ${libro.pagine} pp.` : ''}
                      {libro?.formato ? ` · ${libro.formato}` : ''}
                      {libro?.isbn ? ` · ISBN ${libro.isbn}` : ' · Senza ISBN'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => gestisciElimina(riga.id)}
                    style={{ padding: '0.45rem 0.75rem', borderRadius: 6, cursor: 'pointer', flexShrink: 0 }}
                  >
                    Elimina
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
