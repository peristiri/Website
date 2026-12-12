import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Configurazione Supabase mancante (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).');
  }

  return createClient(url, key);
}

const MAPPA_LINGUE = {
  it: 'Italiano',
  ita: 'Italiano',
  en: 'Inglese',
  eng: 'Inglese',
  fr: 'Francese',
  fre: 'Francese',
  fra: 'Francese',
  es: 'Spagnolo',
  spa: 'Spagnolo',
  de: 'Tedesco',
  ger: 'Tedesco',
  deu: 'Tedesco',
  pt: 'Portoghese',
  por: 'Portoghese',
  ru: 'Russo',
  rus: 'Russo',
  la: 'Latino',
  lat: 'Latino',
  el: 'Greco',
  gre: 'Greco',
  ell: 'Greco',
};

function normalizzaIsbn(raw) {
  if (!raw) return '';
  return String(raw).replace(/[^0-9Xx]/g, '').toUpperCase();
}

function isbnValido(isbn) {
  return /^(?:\d{10}|\d{9}X|\d{13})$/.test(isbn);
}

function normalizzaLingua(codice) {
  if (!codice) return '';
  const pulito = String(codice).toLowerCase().trim();
  const base = pulito.split(/[-_/]/).pop();
  return MAPPA_LINGUE[base] || pulito.toUpperCase();
}

async function cercaSuOpenLibrary(isbn) {
  try {
    const res = await fetch(`https://openlibrary.org/isbn/${isbn}.json`, { headers: { 'User-Agent': 'ScambioLibriRoma/1.0 (catalogo-isbn)', }, next: { revalidate: 86400 }, });  if (!res.ok) return null; const libro = await res.json();  const autori = []; if (Array.isArray(libro.authors)) { for (const a of libro.authors.slice(0, 3)) { if (a?.key) { try { const resAutore = await fetch(`https://openlibrary.org${a.key}.json`, {
              headers: {
                'User-Agent': 'ScambioLibriRoma/1.0 (catalogo-isbn)',
              },
              next: { revalidate: 86400 },
            });
            if (resAutore.ok) {
              const datiAutore = await resAutore.json();
              if (datiAutore?.name) autori.push(datiAutore.name);
            }
          } catch (_e) {}
        }
      }
    }

    const codiceLingua = Array.isArray(libro.languages) && libro.languages[0]?.key
      ? libro.languages[0].key
      : '';

    return {
      titolo: libro.title?.trim() || '',
      autore: autori.join(', '),
      lingua: normalizzaLingua(codiceLingua),
      editore: Array.isArray(libro.publishers) && libro.publishers[0]
        ? String(libro.publishers[0]).trim()
        : '',
      pagine: Number.isInteger(libro.number_of_pages) && libro.number_of_pages > 0
        ? libro.number_of_pages
        : null,
      formato: libro.physical_dimensions?.trim() || '',
    };
  } catch (_e) {
    return null;
  }
}

async function cercaSuGoogleBooks(isbn) {
  try {
    const res = await fetch(
      `
