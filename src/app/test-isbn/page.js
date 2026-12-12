'use client';

import { useState } from 'react';

export default function TestIsbnPage() {
  const [isbn, setIsbn] = useState('');
  const [risultato, setRisultato] = useState(null);
  const [errore, setErrore] = useState('');
  const [caricamento, setCaricamento] = useState(false);

  async function gestisciRicerca(e) {
    e.preventDefault();
    setErrore('');
    setRisultato(null);

    if (!isbn.trim()) {
      setErrore('Inserisci un ISBN prima di cercare.');
      return;
    }

    setCaricamento(true);
    try {
      const res = await fetch(`/api/isbn?isbn=${encodeURIComponent(isbn.trim())}`);
      const dati = await res.json();

      if (!res.ok) {
        setErrore(dati.errore || 'Errore durante la richiesta.');
      } else {
        setRisultato(dati);
      }
    } catch (_err) {
      setErrore('Errore di rete durante la chiamata a /api/isbn.');
    } finally {
      setCaricamento(false);
    }
  }

  return (
    <main style={{ maxWidth: 640, margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Test API ISBN</h1>

      <form onSubmit={gestisciRicerca} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
        <input
          type="text"
          value={isbn}
          onChange={(e) => setIsbn(e.target.value)}
          placeholder="Es. 9788806218966"
          style={{ flex: 1, padding: '0.5rem 0.75rem' }}
        />
        <button type="submit" disabled={caricamento} style={{ padding: '0.5rem 1rem', cursor: 'pointer' }}>
          {caricamento ? 'Cerco...' : 'Cerca'}
        </button>
      </form>

      {errore && (
        <p style={{ color: 'crimson' }}>{errore}</p>
      )}

      {risultato && (
        <pre
          style={{
            padding: '1rem',
            border: '1px solid var(--border, #ccc)',
            borderRadius: 8,
            overflowX: 'auto',
            fontSize: '0.875rem',
          }}
        >
          {JSON.stringify(risultato, null, 2)}
        </pre>
      )}
    </main>
  );
}
