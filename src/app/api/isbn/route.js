import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const USER_AGENT = 'ScambioLibriRoma/1.0 (catalogo-isbn)';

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

function pulisciTesto(val) {
  if (!val) return '';
  return String(val).replace(/\s+/g, ' ').trim();
}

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

function estraiNomiAutori(lista) {
  if (!Array.isArray(lista)) return [];
  const nomi = [];
  for (const item of lista.slice(0, 4)) {
    const nome = pulisciTesto(typeof item === 'string' ? item : item && item.name);
    if (nome && !nomi.includes(nome)) {
      nomi.push(nome);
    }
  }
  return nomi;
}

async function fetchJsonSicuro(url, extraHeaders) {
  const headers = Object.assign({ 'User-Agent': USER_AGENT }, extraHeaders || {});
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(6000),
    next: { revalidate: 86400 },
  });
  if (!res.ok) return null;
  return res.json();
}

async function recuperaAutoriDaRiferimenti(riferimenti) {
  if (!Array.isArray(riferimenti) || riferimenti.length === 0) return [];
  const nomi = [];

  for (const ref of riferimenti.slice(0, 3)) {
    const key = ref && (ref.key || (ref.author && ref.author.key));
    if (!key) continue;
    try {
      const datiAutore = await fetchJsonSicuro('https://openlibrary.org' + key + '.json');
      const nome = pulisciTesto(datiAutore && datiAutore.name);
      if (nome && !nomi.includes(nome)) {
        nomi.push(nome);
      }
    } catch (_e) {}
  }

  return nomi;
}

async function cercaSuOpenLibrary(isbn) {
  try {
    const libro = await fetchJsonSicuro(
      'https://openlibrary.org/isbn/' + encodeURIComponent(isbn) + '.json'
    );
    if (!libro) return null;

    let autori = estraiNomiAutori(libro.authors);
    if (autori.length === 0 && Array.isArray(libro.authors)) {
      autori = await recuperaAutoriDaRiferimenti(libro.authors);
    }

    if (autori.length === 0 && Array.isArray(libro.works) && libro.works[0] && libro.works[0].key) {
      try {
        const work = await fetchJsonSicuro('https://openlibrary.org' + libro.works[0].key + '.json');
        if (work) {
          autori = estraiNomiAutori(work.authors);
          if (autori.length === 0 && Array.isArray(work.authors)) {
            autori = await recuperaAutoriDaRiferimenti(work.authors);
          }
        }
      } catch (_e) {}
    }

    let codiceLingua = '';
    if (Array.isArray(libro.languages) && libro.languages[0] && libro.languages[0].key) {
      codiceLingua = libro.languages[0].key;
    } else if (Array.isArray(libro.works) && libro.works[0] && libro.works[0].key) {
      try {
        const work = await fetchJsonSicuro('https://openlibrary.org' + libro.works[0].key + '.json');
        if (work && Array.isArray(work.languages) && work.languages[0] && work.languages[0].key) {
          codiceLingua = work.languages[0].key;
        }
      } catch (_e) {}
    }

    const pagineRaw = Number(libro.number_of_pages);
    const pagine = Number.isInteger(pagineRaw) && pagineRaw > 0 ? pagineRaw : null;

    return {
      titolo: pulisciTesto(libro.title),
      autore: autori.join(', '),
      lingua: normalizzaLingua(codiceLingua),
      editore: Array.isArray(libro.publishers) && libro.publishers[0]
        ? pulisciTesto(libro.publishers[0])
        : '',
      pagine,
      formato: pulisciTesto(libro.physical_dimensions),
    };
  } catch (_e) {
    return null;
  }
}

async function cercaSuGoogleBooks(isbn) {
  try {
    const dati = await fetchJsonSicuro(
      'https://www.googleapis.com/books/v1/volumes?q=isbn:' + encodeURIComponent(isbn)
    );
    const info = dati && dati.items && dati.items[0] && dati.items[0].volumeInfo;
    if (!info) return null;

    let formato = '';
    if (info.dimensions) {
      const parti = [
        pulisciTesto(info.dimensions.height),
        pulisciTesto(info.dimensions.width),
        pulisciTesto(info.dimensions.thickness),
      ].filter(Boolean);
      if (parti.length > 0) {
        formato = parti.join(' x ');
      }
    }

    const pagineRaw = Number(info.pageCount);
    const pagine = Number.isInteger(pagineRaw) && pagineRaw > 0 ? pagineRaw : null;

    const autori = estraiNomiAutori(info.authors);

    return {
      titolo: pulisciTesto(info.title),
      autore: autori.join(', '),
      lingua: normalizzaLingua(info.language),
      editore: pulisciTesto(info.publisher),
      pagine,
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
