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
  italiano: 'Italiano',
  italian: 'Italiano',
  en: 'Inglese',
  eng: 'Inglese',
  inglese: 'Inglese',
  english: 'Inglese',
  fr: 'Francese',
  fre: 'Francese',
  fra: 'Francese',
  francese: 'Francese',
  french: 'Francese',
  es: 'Spagnolo',
  spa: 'Spagnolo',
  spagnolo: 'Spagnolo',
  spanish: 'Spagnolo',
  de: 'Tedesco',
  ger: 'Tedesco',
  deu: 'Tedesco',
  tedesco: 'Tedesco',
  german: 'Tedesco',
  pt: 'Portoghese',
  por: 'Portoghese',
  portoghese: 'Portoghese',
  ru: 'Russo',
  rus: 'Russo',
  russo: 'Russo',
  la: 'Latino',
  lat: 'Latino',
  latino: 'Latino',
  el: 'Greco',
  gre: 'Greco',
  ell: 'Greco',
  greco: 'Greco',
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
  return String(val)
    // Rimuove marcatori UNIMARC di non-ordinamento (\u0088, \u0089) e altri caratteri di controllo
    .replace(/[\u0000-\u001F\u007F-\u009F\uFFFD]/g, '')
    // Ricompatta lo spazio lasciato dopo l'apostrofo (es. "L' elenco" -> "L'elenco")
    .replace(/([A-Za-zÀ-ÖØ-öø-ÿ])['’]\s+(?=[A-Za-zÀ-ÖØ-öø-ÿ])/g, "$1'")
    .replace(/\s+/g, ' ')
    .trim();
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

function isIsbnItaliano(isbn) {
  return (
    isbn.startsWith('97888') ||
    isbn.startsWith('97912') ||
    (isbn.length === 10 && isbn.startsWith('88'))
  );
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
  return MAPPA_LINGUE[base] || MAPPA_LINGUE[pulito] || pulito.toUpperCase();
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
  if (/fiction|novel|narrativa|literary|letteratura/.testo) return 'Narrativa';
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

function normalizzaNomeAutoreSbn(autoreRaw) {
  const pulito = pulisciTesto(autoreRaw)
    .replace(/\s*<[^>]+>/g, '')
    .replace(/\s*\(\d{4}[-–]\d{0,4}\)/g, '')
    .trim();
  if (!pulito) return '';
  if (pulito.includes(',')) {
    const [cognome, nome] = pulito.split(',').map((p) => p.trim());
    if (cognome && nome) return `${nome} ${cognome}`;
  }
  return pulito;
}

function pulisciTitoloSbn(titoloRaw) {
  const pulito = pulisciTesto(titoloRaw);
  if (!pulito) return '';
  // Rimuove la formulazione di responsabilità dopo " / " (es. "Titolo / Autore")
  return pulito.split(/\s+\/\s+/)[0].trim();
}

function estraiEditoreSbn(pubblicazioneRaw) {
  const pulito = pulisciTesto(pubblicazioneRaw).replace(/[\[\]]/g, '');
  if (!pulito) return '';
  // Formato tipico SBN: "Milano : Feltrinelli, 2022"
  const dopoDuePunti = pulito.includes(':') ? pulito.split(':').slice(1).join(':') : pulito;
  return dopoDuePunti.split(',')[0].trim();
}

function parsaDescrizioneFisicaSbn(descRaw) {
  const pulito = pulisciTesto(descRaw);
  if (!pulito) return { pagine: null, formato: '' };

  let pagine = null;
  const matchPagine = pulito.match(/(\d+)\s*p\./i);
  if (matchPagine) {
    const num = Number(matchPagine[1]);
    if (Number.isInteger(num) && num > 0) pagine = num;
  }

  let formato = '';
  const matchCm = pulito.match(/(\d+(?:[.,]\d+)?\s*cm)/i);
  if (matchCm) {
    formato = matchCm[1];
  }

  return { pagine, formato };
}

async function fetchJsonSicuro(url, extraHeaders) {
  const headers = Object.assign({ 'User-Agent': USER_AGENT }, extraHeaders || {});
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(6000),
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return res.json();
}

async function cercaSingoloSuOpacSbn(codice) {
  let ricerca = null;
  try {
    ricerca = await fetchJsonSicuro(
      'https://opac.sbn.it/opacmobilegw/search.json?isbn=' + encodeURIComponent(codice)
    );
  } catch (_e) {
    return null;
  }

  const brief =
    ricerca && Array.isArray(ricerca.briefRecords) && ricerca.briefRecords[0]
      ? ricerca.briefRecords[0]
      : null;

  if (!brief) return null;

  let full = null;
  if (brief.codiceIdentificativo) {
    try {
      full = await fetchJsonSicuro(
        'https://opac.sbn.it/opacmobilegw/full.json?bid=' +
          encodeURIComponent(brief.codiceIdentificativo)
      );
    } catch (_e) {}
  }

  const titolo = pulisciTitoloSbn((full && full.titolo) || brief.titolo);
  const autore = normalizzaNomeAutoreSbn(
    (full && full.autorePrincipale) || brief.autorePrincipale
  );
  const editore = estraiEditoreSbn(
    (full && full.pubblicazione) || brief.pubblicazione
  );
  const lingua = normalizzaLingua(
    (full && full.linguaPubblicazione) || brief.linguaPubblicazione || 'it'
  );
  const { pagine, formato } = parsaDescrizioneFisicaSbn(
    (full && full.descrizioneFisica) || brief.descrizioneFisica
  );

  const categorie = [
    ...(full && Array.isArray(full.soggetti) ? full.soggetti : []),
    ...(full && full.collezione ? [full.collezione] : []),
  ];

  const scheda = {
    titolo,
    autore,
    genere: mappaGenere(categorie),
    lingua,
    editore,
    pagine,
    formato,
  };

  if (!scheda.titolo && !scheda.autore && !scheda.editore) {
    return null;
  }

  return scheda;
}

async function cercaSuOpacSbn(variantiIsbn) {
  for (const codice of variantiIsbn) {
    const risultato = await cercaSingoloSuOpacSbn(codice);
    if (risultato) return risultato;
  }
  return null;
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

function unisciDatiApi(sbn, ol, gb, preferisciSbn) {
  const fonti = preferisciSbn ? [sbn, ol, gb] : [ol, gb, sbn];
  const attive = [
    sbn ? 'opacsbn' : null,
    ol ? 'openlibrary' : null,
    gb ? 'googlebooks' : null,
  ].filter(Boolean);

  if (attive.length === 0) return null;

  const primoValore = (campo) => {
    for (const f of fonti) {
      if (f && f[campo]) return f[campo];
    }
    return '';
  };

  const primoNumero = (campo) => {
    for (const f of fonti) {
      if (f && f[campo] != null) return f[campo];
    }
    return null;
  };

  const genereScelto =
    fonti.map((f) => f && f.genere).find((g) => g && g !== 'Vario') || 'Vario';

  const base = {
    titolo: primoValore('titolo'),
    autore: primoValore('autore'),
    genere: genereScelto,
    lingua: primoValore('lingua'),
    editore: primoValore('editore'),
    pagine: primoNumero('pagine'),
    formato: primoValore('formato'),
  };

  if (!base.titolo && !base.autore && !base.editore) {
    return null;
  }

  const fonte = attive.length === 1 ? attive[0] : attive.join('+');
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
    const [datiSbn, datiOl, datiGb] = await Promise.all([
      cercaSuOpacSbn(variantiIsbn),
      cercaSuOpenLibrary(variantiIsbn),
      cercaSuGoogleBooks(variantiIsbn),
    ]);
    const uniti = unisciDatiApi(datiSbn, datiOl, datiGb, isIsbnItaliano(isbn));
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
