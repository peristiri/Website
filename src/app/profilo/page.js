import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const USER_AGENT = 'ScambioLibriRoma/1.0 (catalogo-isbn)';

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

function pulisciTesto(val) {
  if (!val) return '';
  return String(val).replace(/\s+/g, ' ').trim();
}

function normalizzaIsbn(raw) {
  if (!raw) return '';
  return String(raw).replace(/[^0-9Xx]/g, '').toUpperCase();
}

function isbn10Valido(isbn10) {
  if (!/^\d{9}[\dX]$/.test(isbn10)) return false;
  let somma = 0;
  for (let i = 0; i < 9; i += 1) {
    somma += (i + 1) * Number(isbn10[i]);
  }
  const ultimo = isbn10[9] === 'X' ? 10 : Number(isbn10[9]);
  somma += 10 * ultimo;
  return somma % 11 === 0;
}

function isbn13Valido(isbn13) {
  if (!/^\d{13}$/.test(isbn13)) return false;
  let somma = 0;
  for (let i = 0; i < 12; i += 1) {
    const peso = i % 2 === 0 ? 1 : 3;
    somma += peso * Number(isbn13[i]);
  }
  const check = (10 - (somma % 10)) % 10;
  return check === Number(isbn13[12]);
}

function isbnValido(isbn) {
  if (isbn.length === 10) return isbn10Valido(isbn);
  if (isbn.length === 13) return isbn13Valido(isbn);
  return false;
}

function calcolaCheckDigitIsbn10(corpo9) {
  let somma = 0;
  for (let i = 0; i < 9; i += 1) {
    somma += (i + 1) * Number(corpo9[i]);
  }
  const resto = somma % 11;
  return resto === 10 ? 'X' : String(resto);
}

function calcolaCheckDigitIsbn13(corpo12) {
  let somma = 0;
  for (let i = 0; i < 12; i += 1) {
    somma += (i % 2 === 0 ? 1 : 3) * Number(corpo12[i]);
  }
  return String((10 - (somma % 10)) % 10);
}

function ottieniVariantiIsbn(isbn) {
  const varianti = [isbn];

  if (isbn.length === 13 && isbn.startsWith('978')) {
    const corpo9 = isbn.slice(3, 12);
    const isbn10 = corpo9 + calcolaCheckDigitIsbn10(corpo9);
    if (isbn10Valido(isbn10) && !varianti.includes(isbn10)) {
      varianti.push(isbn10);
    }
  } else if (isbn.length === 10) {
    const corpo12 = '978' + isbn.slice(0, 9);
    const isbn13 = corpo12 + calcolaCheckDigitIsbn13(corpo12);
    if (isbn13Valido(isbn13) && !varianti.includes(isbn13)) {
      varianti.push(isbn13);
    }
  }

  return varianti;
}

function normalizzaLingua(codice) {
  if (!codice) return '';
  const pulito = String(codice).toLowerCase().trim();
  const base = pulito.split(/[-_/]/).pop();
  return MAPPA_LINGUE[base] || pulito.toUpperCase();
}

function mappaGenere(categorie) {
  const testo = (Array.isArray(categorie) ? categorie.join(' ') : String(categorie || ''))
    .toLowerCase();

  if (!testo) return 'Vario';
  if (/fantasy|fantastico|magia|draghi/.test(testo)) return 'Fantasy';
  if (/science fiction|sci-?fi|fantascienza|cyberpunk|space/.test(testo)) return 'Fantascienza';
  if (/mystery|thriller|crime|detective|giallo|noir|poliziesco/.test(testo)) return 'Giallo / Thriller';
  if (/horror|terrore|gotico/.test(testo)) return 'Horror';
  if (/romance|love|romanzo rosa|rosa/.test(testo)) return 'Romanzo / Rosa';
  if (/adventure|avventura/.test(testo)) return 'Avventura';
  if (/history|historical|storia|storico/.test(testo)) return 'Storico';
  if (/biography|autobiography|memoir|biografia/.test(testo)) return 'Biografia';
  if (/comic|manga|graphic novel|fumetti/.test(testo)) return 'Fumetti / Manga';
  if (/poetry|drama|theater|theatre|poesia|teatro/.test(testo)) return 'Poesia / Teatro';
  if (/juvenile|young adult|\bya\b|children|ragazzi/.test(testo)) return 'Ragazzi / Young Adult';
  if (/fiction|novel|narrativa|literary/.test(testo)) return 'Narrativa';
  if (/non-?fiction|philosophy|politics|science|psychology|essay|saggistica|filosofia|psicologia/.test(testo)) {
    return 'Saggistica';
  }

  return GENERI.includes(testo) ? testo : 'Vario';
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
    signal: AbortSignal.timeout(5500),
    cache: 'no-store',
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

async function cercaSingoloSuOpenLibrary(codice) {
  let libro = null;
  try {
    libro = await fetchJsonSicuro(
      'https://openlibrary.org/isbn/' + encodeURIComponent(codice) + '.json'
    );
  } catch (_e) {
    return null;
  }

  if (!libro || typeof libro !== 'object') return null;

  let autori = estraiNomiAutori(libro.authors);
  if (autori.length === 0 && Array.isArray(libro.authors)) {
    autori = await recuperaAutoriDaRiferimenti(libro.authors);
  }

  let work = null;
  if (Array.isArray(libro.works) && libro.works[0] && libro.works[0].key) {
    try {
      work = await fetchJsonSicuro('https://openlibrary.org' + libro.works[0].key + '.json');
      if (work && autori.length === 0) {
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
  } else if (work && Array.isArray(work.languages) && work.languages[0] && work.languages[0].key) {
    codiceLingua = work.languages[0].key;
  }

  const categorie = [
    ...(Array.isArray(libro.subjects) ? libro.subjects : []),
    ...(work && Array.isArray(work.subjects) ? work.subjects : []),
  ];

  const pagineRaw = Number(libro.number_of_pages);
  const pagine = Number.isInteger(pagineRaw) && pagineRaw > 0 ? pagineRaw : null;

  const scheda = {
    titolo: pulisciTesto(libro.title || (work && work.title)),
    autore: autori.join(', '),
    genere: mappaGenere(categorie),
    lingua: normalizzaLingua(codiceLingua),
    editore:
      Array.isArray(libro.publishers) && libro.publishers[0]
        ? pulisciTesto(libro.publishers[0])
        : '',
    pagine,
    formato: pulisciTesto(libro.physical_dimensions),
  };

  if (!scheda.titolo && !scheda.autore && !scheda.editore) {
    return null;
  }

  return scheda;
}

async function cercaSuOpenLibrary(variantiIsbn) {
  for (const codice of variantiIsbn) {
    const risultato = await cercaSingoloSuOpenLibrary(codice);
    if (risultato) return risultato;
  }
  return null;
}

function estraiSchedaGoogleVolume(info) {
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

  const scheda = {
    titolo: pulisciTesto(info.title),
    autore: autori.join(', '),
    genere: mappaGenere(info.categories),
    lingua: normalizzaLingua(info.language),
    editore: pulisciTesto(info.publisher),
    pagine,
    formato,
  };

  if (!scheda.titolo && !scheda.autore && !scheda.editore) {
    return null;
  }

  return scheda;
}

async function cercaSuGoogleBooks(variantiIsbn) {
  const queryDaProvare = [];
  for (const codice of variantiIsbn) {
    queryDaProvare.push('https://www.googleapis.com/books/v1/volumes?q=isbn:' + encodeURIComponent(codice));
  }
  for (const codice of variantiIsbn) {
    queryDaProvare.push('https://www.googleapis.com/books/v1/volumes?q=' + encodeURIComponent(codice));
  }

  for (const url of queryDaProvare) {
    try {
      const dati = await fetchJsonSicuro(url);
      const items = dati && Array.isArray(dati.items) ? dati.items : [];
      for (const item of items) {
        const scheda = estraiSchedaGoogleVolume(item && item.volumeInfo);
        if (scheda && scheda.titolo) {
          return scheda;
        }
      }
      if (items[0]) {
        const schedaFallback = estraiSchedaGoogleVolume(items[0].volumeInfo);
        if (schedaFallback) return schedaFallback;
      }
    } catch (_e) {}
  }

  return null;
}

function unisciDatiApi(ol, gb) {
  if (!ol && !gb) return null;

  const genereScelto =
    (ol && ol.genere && ol.genere !== 'Vario' ? ol.genere : '') ||
    (gb && gb.genere && gb.genere !== 'Vario' ? gb.genere : '') ||
    'Vario';

  const base = {
    titolo: (ol && ol.titolo) || (gb && gb.titolo) || '',
    autore: (ol && ol.autore) || (gb && gb.autore) || '',
    genere: genereScelto,
    lingua: (ol && ol.lingua) || (gb && gb.lingua) || '',
    editore: (ol && ol.editore) || (gb && gb.editore) || '',
    pagine: (ol && ol.pagine) || (gb && gb.pagine) || null,
    formato: (ol && ol.formato) || (gb && gb.formato) || '',
  };

  if (!base.titolo && !base.autore && !base.editore) {
    return null;
  }

  let fonte = 'misto';
  if (ol && !gb) fonte = 'openlibrary';
  else if (!ol && gb) fonte = 'googlebooks';

  return { ...base, fonte };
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

  const variantiIsbn = ottieniVariantiIsbn(isbn);

  const { data: schedeEsistenti, error: dbError } = await supabase
    .from('catalogo_libri')
    .select('id, isbn, origine, titolo, autore, genere, lingua, editore, pagine, formato, data_creazione')
    .in('isbn', variantiIsbn)
    .order('data_creazione', { ascending: true });

  if (dbError) {
    return NextResponse.json(
      { errore: 'Errore durante la consultazione del catalogo.' },
      { status: 500 }
    );
  }

  const schedaApiDb = (schedeEsistenti || []).find((s) => s.origine === 'api') || null;
  const variantiManuali = (schedeEsistenti || []).filter((s) => s.origine === 'manual');

  let propostaApi = schedaApiDb ? { ...schedaApiDb, fonte: 'catalogo' } : null;
  if (!propostaApi) {
    const [datiOl, datiGb] = await Promise.all([
      cercaSuOpenLibrary(variantiIsbn),
      cercaSuGoogleBooks(variantiIsbn),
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
    variantiProvate: variantiIsbn,
    schedaApi: propostaApi,
    variantiManuali,
  });
}
