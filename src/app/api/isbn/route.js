import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      'Configurazione Supabase mancante (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).'
    );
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
    const endpoint = 'https://openlibrary.org/isbn/' + encodeURIComponent(isbn) + '.json';
    const res = await fetch(endpoint, {
      headers: {
        'User-Agent': 'ScambioLibriRoma/1.0 (catalogo-isbn)',
      },
      next: { revalidate: 86400 },
    });

    if (!res.ok) return null;
    const libro = await res.json();

    const autori = [];
    if (Array.isArray(libro.authors)) {
      for (const a of libro.authors.slice(0, 3)) {
        if (a && a.key) {
          try {
            const autoreUrl = 'https://openlibrary.org' + a.key + '.json';
            const resAutore = await fetch(autoreUrl, {
              headers: {
                'User-Agent': 'ScambioLibriRoma/1.0 (catalogo-isbn)',
              },
              next: { revalidate: 86400 },
            });
            if (resAutore.ok) {
              const datiAutore = await resAutore.json();
              if (datiAutore && datiAutore.name) autori.push(datiAutore.name);
            }
          } catch (_e) {}
        }
      }
    }

    const codiceLingua = Array.isArray(libro.languages) && libro.languages[0] && libro.languages[0].key
      ? libro.languages[0].key
      : '';

    return {
      titolo: libro.title ? String(libro.title).trim() : '',
      autore: autori.join(', '),
      lingua: normalizzaLingua(codiceLingua),
      editore: Array.isArray(libro.publishers) && libro.publishers[0]
        ? String(libro.publishers[0]).trim()
        : '',
      pagine: Number.isInteger(libro.number_of_pages) && libro.number_of_pages > 0
        ? libro.number_of_pages
        : null,
      formato: libro.physical_dimensions ? String(libro.physical_dimensions).trim() : '',
    };
  } catch (_e) {
    return null;
  }
}

async function cercaSuGoogleBooks(isbn) {
  try {
    const endpoint = 'https://www.googleapis.com/books/v1/volumes?q=isbn:' + encodeURIComponent(isbn);
    const res = await fetch(endpoint, { next: { revalidate: 86400 } });

    if (!res.ok) return null;
    const dati = await res.json();
    const info = dati && dati.items && dati.items[0] && dati.items[0].volumeInfo;
    if (!info) return null;

    let formato = '';
    if (info.dimensions) {
      const parti = [
        info.dimensions.height,
        info.dimensions.width,
        info.dimensions.thickness,
      ].filter(Boolean);
      if (parti.length > 0) {
        formato = parti.join(' x ');
      }
    }

    return {
      titolo: info.title ? String(info.title).trim() : '',
      autore: Array.isArray(info.authors) ? info.authors.join(', ') : '',
      lingua: normalizzaLingua(info.language),
      editore: info.publisher ? String(info.publisher).trim() : '',
      pagine: Number.isInteger(info.pageCount) && info.pageCount > 0
        ? info.pageCount
        : null,
      formato,
    };
  } catch (_e) {
    return null;
  }
}

function unisciDatiApi(ol, gb) {
  if (!ol && !gb) return null;

  const base = {
    titolo: (ol && ol.titolo) || (gb && gb.titolo) || '',
    autore: (ol && ol.autore) || (gb && gb.autore) || '',
    lingua: (ol && ol.lingua) || (gb && gb.lingua) || '',
    editore: (ol && ol.editore) || (gb && gb.editore) || '',
    pagine: (ol && ol.pagine) || (gb && gb.pagine) || null,
    formato: (ol && ol.formato) || (gb && gb.formato) || '',
  };

  if (!base.titolo && !base.autore && !base.editore) {
    return null;
  }

  return base;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const isbn = normalizzaIsbn(searchParams.get('isbn'));

  if (!isbn || !isbnValido(isbn)) {
    return NextResponse.json(
      { errore: 'Inserisci un codice ISBN valido (10 o 13 cifre).' },
      { status: 400 }
    );
  }

  let supabase;
  try {
    supabase = getSupabaseClient();
  } catch (err) {
    return NextResponse.json(
      { errore: err.message },
      { status: 500 }
    );
  }

  const { data: schedeEsistenti, error: dbError } = await supabase
    .from('catalogo_libri')
    .select('id, isbn, origine, titolo, autore, lingua, editore, pagine, formato, data_creazione')
    .eq('isbn', isbn)
    .order('data_creazione', { ascending: true });

  if (dbError) {
    return NextResponse.json(
      { errore: 'Errore durante la consultazione del catalogo.' },
      { status: 500 }
    );
  }

  const schedaApiDb = (schedeEsistenti || []).find((s) => s.origine === 'api') || null;
  const variantiManuali = (schedeEsistenti || []).filter((s) => s.origine === 'manual');

  let propostaApi = schedaApiDb;
  if (!propostaApi) {
    const [datiOl, datiGb] = await Promise.all([
      cercaSuOpenLibrary(isbn),
      cercaSuGoogleBooks(isbn),
    ]);
    const uniti = unisciDatiApi(datiOl, datiGb);
    if (uniti) {
      propostaApi = {
        id: null,
        isbn,
        origine: 'api',
        ...uniti,
      };
    }
  }

  return NextResponse.json({
    isbn,
    schedaApi: propostaApi,
    variantiManuali,
  });
}
