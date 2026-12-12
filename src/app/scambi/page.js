'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../../lib/supabase';

const GENERI_FILTRO = [
  'Tutti',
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

export default function BachecaScambiPage() {
  const [elementi, setElementi] = useState([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState('');

  const [genereFiltro, setGenereFiltro] = useState('Tutti');
  const [titoloFiltro, setTitoloFiltro] = useState('');
  const [autoreFiltro, setAutoreFiltro] = useState('');
  const [editoreFiltro, setEditoreFiltro] = useState('');
  const [linguaFiltro, setLinguaFiltro] = useState('');
  const [isbnFiltro, setIsbnFiltro] = useState('');

  useEffect(() => {
    let attivo = true;
    async function caricaDisponibili() {
      setCaricamento(true);
      setErrore('');
      try {
        const { data, error } = await supabase
          .from('libreria_utente')
          .select(`
            id,
            utente_id,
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
          .eq('disponibile', true)
          .order('data_aggiunta', { ascending: false });

        if (error) throw error;
        if (attivo) {
          setElementi(data || []);
        }
      } catch (err) {
        if (attivo) {
          setErrore(err.message || 'Errore nel caricamento degli scambi disponibili.');
        }
      } finally {
        if (attivo) {
          setCaricamento(false);
        }
      }
    }

    caricaDisponibili();
    return () => {
      attivo = false;
    };
  }, []);

  const risultatiFiltrati = useMemo(() => {
    const t = titoloFiltro.trim().toLowerCase();
    const a = autoreFiltro.trim().toLowerCase();
    const e = editoreFiltro.trim().toLowerCase();
    const l = linguaFiltro.trim().toLowerCase();
    const i = isbnFiltro.replace(/[^0-9Xx]/g, '').toLowerCase();

    return elementi.filter((riga) => {
      const libro = riga.catalogo_libri;
      if (!libro || riga.disponibile !== true) return false;

      if (genereFiltro !== 'Tutti' && (libro.genere || 'Vario') !== genereFiltro) {
        return false;
      }
      if (t && !(libro.titolo || '').toLowerCase().includes(t)) return false;
      if (a && !(libro.autore || '').toLowerCase().includes(a)) return false;
      if (e && !(libro.editore || '').toLowerCase().includes(e)) return false;
      if (l && !(libro.lingua || '').toLowerCase().includes(l)) return false;
      if (i && !(libro.isbn || '').toLowerCase().includes(i)) return false;

      return true;
    });
  }, [elementi, genereFiltro, titoloFiltro, autoreFiltro, editoreFiltro, linguaFiltro, isbnFiltro]);

  function resetFiltri() {
    setGenereFiltro('Tutti');
    setTitoloFiltro('');
    setAutoreFiltro('');
    setEditoreFiltro('');
    setLinguaFiltro('');
    setIsbnFiltro('');
  }

  return (
    <div style={{ maxWidth: 920, margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Bacheca Scambi</h1>
      <p>Libri attualmente disponibili allo scambio e non prenotati.</p>

      <section
        style={{
          border: '1px solid var(--border, #ccc)',
          borderRadius: 8,
          padding: '1rem',
          marginBottom: '2rem',
          display: 'grid',
          gap: '0.75rem',
        }}
      >
        <h2>Filtri di ricerca</h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
          <select
            aria-label="Genere"
            value={genereFiltro}
            onChange={(e) => setGenereFiltro(e.target.value)}
            style={{ padding: '0.5rem 0.75rem' }}
          >
            {GENERI_FILTRO.map((g) => (
              <option key={g} value={g}>
                {g === 'Tutti' ? 'Tutti i generi' : g}
              </option>
            ))}
          </select>

          <input
            type="text"
            placeholder="Titolo"
            value={titoloFiltro}
            onChange={(e) => setTitoloFiltro(e.target.value)}
            style={{ padding: '0.5rem 0.75rem' }}
          />

          <input
            type="text"
            placeholder="Autore"
            value={autoreFiltro}
            onChange={(e) => setAutoreFiltro(e.target.value)}
            style={{ padding: '0.5rem 0.75rem' }}
          />

          <input
            type="text"
            placeholder="Editore"
            value={editoreFiltro}
            onChange={(e) => setEditoreFiltro(e.target.value)}
            style={{ padding: '0.5rem 0.75rem' }}
          />

          <input
            type="text"
            placeholder="Lingua"
            value={linguaFiltro}
            onChange={(e) => setLinguaFiltro(e.target.value)}
            style={{ padding: '0.5rem 0.75rem' }}
          />

          <input
            type="text"
            placeholder="ISBN"
            value={isbnFiltro}
            onChange={(e) => setIsbnFiltro(e.target.value)}
            style={{ padding: '0.5rem 0.75rem' }}
          />
        </div>

        <div>
          <button type="button" onClick={resetFiltri} style={{ padding: '0.45rem 0.85rem', cursor: 'pointer' }}>
            Azzera filtri
          </button>
        </div>
      </section>

      <section>
        <h2>Disponibili ({risultatiFiltrati.length})</h2>

        {caricamento ? (
          <p>Caricamento libri disponibili...</p>
        ) : errore ? (
          <p style={{ color: 'crimson' }}>{errore}</p>
        ) : risultatiFiltrati.length === 0 ? (
          <p>Nessun libro disponibile corrisponde ai filtri selezionati.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.85rem' }}>
            {risultatiFiltrati.map((riga) => {
              const libro = riga.catalogo_libri;
              return (
                <li
                  key={riga.id}
                  style={{
                    border: '1px solid var(--border, #ccc)',
                    borderRadius: 8,
                    padding: '1rem',
                    display: 'grid',
                    gap: '0.35rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '1rem' }}>
                    <strong>{libro?.titolo}</strong>
                    <span>Disponibile</span>
                  </div>
                  <div>Autore: {libro?.autore || '—'}</div>
                  <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>
                    Genere: <strong>{libro?.genere || 'Vario'}</strong> · Editore: {libro?.editore || '—'} · Lingua: {libro?.lingua || '—'}
                  </div>
                  <div style={{ fontSize: '0.85rem', opacity: 0.8 }}>
                    Pagine: {libro?.pagine ?? '—'} · Formato: {libro?.formato || '—'} · ISBN: {libro?.isbn || 'Senza ISBN'} · Scheda: {libro?.origine || '—'}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
