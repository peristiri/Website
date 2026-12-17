'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';

const QUARTIERI_ROMA = [
  'Appio Latino / San Giovanni',
  'Aurelio / Boccea',
  'Centocelle / Prenestino',
  'Centro Storico',
  'EUR / Laurentina',
  'Flaminio / Parioli',
  'Montesacro / Talenti',
  'Monteverde',
  'Nomentano / Piazza Bologna',
  'Ostiense / Garbatella',
  'Pigneto / Torpignattara',
  'Prati / Vaticano',
  'San Lorenzo / Università',
  'Testaccio / Trastevere',
  'Trieste / Salario',
  'Tuscolana / Cinecittà',
];

function estraiPercorsoDaUrl(url, uid) {
  if (!url || !uid) return null;
  try {
    const senzaQuery = String(url).split('?')[0];
    const marcatore = '/avatar/';
    const idx = senzaQuery.indexOf(marcatore);
    if (idx !== -1) {
      const percorso = senzaQuery.slice(idx + marcatore.length);
      if (percorso.startsWith(`${uid}/`)) {
        return percorso;
      }
    }
  } catch (_e) {}
  return null;
}

async function eliminaVecchiAvatarStorage(uid, currentAvatarUrl) {
  const bucket = supabase.storage.from('avatar');
  const percorsiDaEliminare = new Set();

  const percorsoDaUrl = estraiPercorsoDaUrl(currentAvatarUrl, uid);
  if (percorsoDaUrl) {
    percorsiDaEliminare.add(percorsoDaUrl);
  }

  const { data: fileList, error: listError } = await bucket.list(uid, {
    limit: 50,
  });

  if (!listError && Array.isArray(fileList)) {
    for (const item of fileList) {
      if (item?.name && item.name !== '.emptyFolderPlaceholder') {
        percorsiDaEliminare.add(`${uid}/${item.name}`);
      }
    }
  }

  const listaFinale = Array.from(percorsiDaEliminare);
  if (listaFinale.length === 0) {
    return { error: null };
  }

  const { error } = await bucket.remove(listaFinale);
  return { error };
}

export default function ProfiloPage() {
  const router = useRouter();

  const [userId, setUserId] = useState(null);
  const [email, setEmail] = useState('');
  const [dataCreazione, setDataCreazione] = useState('');

  const [nomeUtente, setNomeUtente] = useState('');
  const [citta, setCitta] = useState('Roma');
  const [quartiere, setQuartiere] = useState('');
  const [descrizione, setDescrizione] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  const [caricamento, setCaricamento] = useState(true);
  const [salvataggio, setSalvataggio] = useState(false);
  const [uploadInCorso, setUploadInCorso] = useState(false);
  const [rimozioneInCorso, setRimozioneInCorso] = useState(false);
  const [logoutInCorso, setLogoutInCorso] = useState(false);
  const [confermaEliminazione, setConfermaEliminazione] = useState(false);
  const [eliminazioneInCorso, setEliminazioneInCorso] = useState(false);
  const [messaggio, setMessaggio] = useState('');
  const [errore, setErrore] = useState('');

  useEffect(() => {
    async function inizializza() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setCaricamento(false);
        return;
      }

      const uid = session.user.id;
      setUserId(uid);

      const [{ data: profilo }, { data: dettagli }] = await Promise.all([
        supabase
          .from('profili')
          .select('email, nome_utente, data_creazione')
          .eq('id', uid)
          .single(),
        supabase
          .from('profili_dettagli')
          .select('citta, quartiere, descrizione, avatar_url')
          .eq('id', uid)
          .maybeSingle(),
      ]);

      if (profilo) {
        setEmail(profilo.email);
        setNomeUtente(profilo.nome_utente || '');
        setDataCreazione(profilo.data_creazione);
      }

      if (dettagli) {
        setCitta(dettagli.citta || 'Roma');
        setQuartiere(dettagli.quartiere || '');
        setDescrizione(dettagli.descrizione || '');
        setAvatarUrl(dettagli.avatar_url || '');
      }

      setCaricamento(false);
    }

    inizializza();
  }, []);

  async function caricaAvatar(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !userId) return;

    setErrore('');
    setMessaggio('');

    if (!file.type.startsWith('image/')) {
      setErrore('Seleziona un file immagine valido (JPG, PNG o WebP).');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrore("L'immagine non può superare i 2 MB.");
      return;
    }

    setUploadInCorso(true);

    const { error: removeError } = await eliminaVecchiAvatarStorage(userId, avatarUrl);
    if (removeError) {
      setErrore('Impossibile rimuovere la vecchia foto profilo.');
      setUploadInCorso(false);
      return;
    }

    const estensioneRaw = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const estensione = estensioneRaw.replace(/[^a-z0-9]/g, '') || 'jpg';
    const percorsoFile = `${userId}/avatar.${estensione}`;

    const { error: uploadError } = await supabase.storage
      .from('avatar')
      .upload(percorsoFile, file, { upsert: true });

    if (uploadError) {
      setErrore('Errore durante il caricamento della foto.');
      setUploadInCorso(false);
      return;
    }

    const { data: publicData } = supabase.storage
      .from('avatar')
      .getPublicUrl(percorsoFile);

    const urlAggiornato = `${publicData.publicUrl}?t=${Date.now()}`;

    const { error: dbError } = await supabase
      .from('profili_dettagli')
      .upsert({
        id: userId,
        citta,
        quartiere: quartiere || null,
        descrizione: descrizione.trim() || null,
        avatar_url: urlAggiornato,
        ultima_modifica: new Date().toISOString(),
      });

    if (dbError) {
      setErrore('Foto caricata, ma impossibile aggiornare il profilo.');
    } else {
      setAvatarUrl(urlAggiornato);
      setMessaggio('Immagine profilo aggiornata.');
      window.dispatchEvent(new Event('profilo-aggiornato'));
    }

    setUploadInCorso(false);
  }

  async function rimuoviAvatar() {
    if (!userId || !avatarUrl) return;

    setErrore('');
    setMessaggio('');
    setRimozioneInCorso(true);

    const { error: removeError } = await eliminaVecchiAvatarStorage(userId, avatarUrl);
    if (removeError) {
      setErrore("Errore durante l'eliminazione della foto dallo storage.");
      setRimozioneInCorso(false);
      return;
    }

    const { error: dbError } = await supabase
      .from('profili_dettagli')
      .upsert({
        id: userId,
        citta,
        quartiere: quartiere || null,
        descrizione: descrizione.trim() || null,
        avatar_url: null,
        ultima_modifica: new Date().toISOString(),
      });

    if (dbError) {
      setErrore('Foto rimossa dallo storage, ma impossibile aggiornare il profilo.');
    } else {
      setAvatarUrl('');
      setMessaggio('Foto profilo rimossa.');
      window.dispatchEvent(new Event('profilo-aggiornato'));
    }

    setRimozioneInCorso(false);
  }

  async function salvaProfilo(e) {
    e.preventDefault();
    if (!userId) return;

    setErrore('');
    setMessaggio('');

    if (!nomeUtente.trim()) {
      setErrore('Il nome utente è obbligatorio.');
      return;
    }

    setSalvataggio(true);

    const [{ error: errProfilo }, { error: errDettagli }] = await Promise.all([
      supabase
        .from('profili')
        .update({ nome_utente: nomeUtente.trim() })
        .eq('id', userId),
      supabase
        .from('profili_dettagli')
        .upsert({
          id: userId,
          citta,
          quartiere: quartiere || null,
          descrizione: descrizione.trim() || null,
          avatar_url: avatarUrl || null,
          ultima_modifica: new Date().toISOString(),
        }),
    ]);

    if (errProfilo || errDettagli) {
      setErrore('Errore durante il salvataggio delle modifiche.');
    } else {
      setMessaggio('Profilo salvato correttamente.');
      window.dispatchEvent(new Event('profilo-aggiornato'));
    }

    setSalvataggio(false);
  }

  async function gestisciLogout() {
    setErrore('');
    setMessaggio('');
    setLogoutInCorso(true);

    const { error } = await supabase.auth.signOut();
    if (error) {
      setErrore('Errore durante la disconnessione.');
      setLogoutInCorso(false);
      return;
    }

    setUserId(null);
    window.dispatchEvent(new Event('profilo-aggiornato'));
    router.push('/accedi');
    router.refresh();
  }

  async function eliminaProfilo() {
    if (!userId) return;

    setErrore('');
    setMessaggio('');
    setEliminazioneInCorso(true);

    await eliminaVecchiAvatarStorage(userId, avatarUrl);

    const { error: errDettagli } = await supabase
      .from('profili_dettagli')
      .delete()
      .eq('id', userId);

    if (errDettagli) {
      setErrore('Impossibile eliminare i dettagli del profilo.');
      setEliminazioneInCorso(false);
      return;
    }

    const { error: errProfilo } = await supabase
      .from('profili')
      .delete()
      .eq('id', userId);

    if (errProfilo) {
      setErrore(
        'Impossibile eliminare il profilo: verifica eventuali dati collegati (come libri o portafoglio) o le regole del database.'
      );
      setEliminazioneInCorso(false);
      return;
    }

    await supabase.auth.signOut();
    setUserId(null);
    window.dispatchEvent(new Event('profilo-aggiornato'));
    router.push('/accedi');
    router.refresh();
  }

  if (caricamento) {
    return <p style={{ textAlign: 'center', color: 'var(--muted)' }}>Caricamento profilo...</p>;
  }

  if (!userId) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <header>
          <h1 className="title">Il mio profilo</h1>
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Personalizza i tuoi dati, il quartiere di riferimento e l&apos;immagine del profilo.
          </p>
        </header>

        <div className="card">
          <p className="subtitle" style={{ marginBottom: '16px' }}>
            Effettua l&apos;accesso per visualizzare e modificare il tuo profilo.
          </p>
          <Link href="/accedi" className="btn-primary" style={{ width: 'auto' }}>
            Accedi
          </Link>
        </div>
      </div>
    );
  }

  const occupatoFoto = uploadInCorso || rimozioneInCorso;
  const occupatoAzione =
    salvataggio || occupatoFoto || logoutInCorso || eliminazioneInCorso;

  return (
    <div className="card">
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div>
          <h1 className="title">Il mio profilo</h1>
          <p className="subtitle">Personalizza i tuoi dati</p>
        </div>

        <button
          type="button"
          onClick={gestisciLogout}
          disabled={occupatoAzione}
          className="btn-compact"
        >
          {logoutInCorso ? 'Uscita...' : 'Esci'}
        </button>
      </div>

      {errore && <div className="alert-error">{errore}</div>}
      {messaggio && <div className="alert-success">{messaggio}</div>}

      <div className="avatar-section">
        {avatarUrl ? (
          <img src={avatarUrl} alt={nomeUtente} className="avatar-img" />
        ) : (
          <div className="avatar-placeholder">
            {nomeUtente?.trim()?.charAt(0).toUpperCase() || '?'}
          </div>
        )}
        <div>
          <label className="label" htmlFor="avatar-input" style={{ marginBottom: '4px' }}>
            Immagine profilo
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <input
              id="avatar-input"
              type="file"
              accept="image/*"
              onChange={caricaAvatar}
              disabled={occupatoFoto || occupatoAzione}
              style={{ fontSize: '13px' }}
            />
            {avatarUrl && (
              <button
                type="button"
                onClick={rimuoviAvatar}
                disabled={occupatoFoto || occupatoAzione}
                className="btn-compact"
              >
                {rimozioneInCorso ? 'Rimozione...' : 'Rimuovi foto'}
              </button>
            )}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>
            {uploadInCorso
              ? 'Caricamento in corso...'
              : rimozioneInCorso
                ? 'Eliminazione in corso...'
                : 'JPG, PNG o WebP (max 2 MB)'}
          </div>
        </div>
      </div>

      <div className="info-box">
        <div className="info-row">
          <span className="info-label">Email</span>
          <strong>{email}</strong>
        </div>
        <div className="info-row">
          <span className="info-label">Iscritto dal</span>
          <strong>{dataCreazione ? new Date(dataCreazione).toLocaleDateString('it-IT') : '-'}</strong>
        </div>
      </div>

      <form onSubmit={salvaProfilo}>
        <div>
          <label className="label">Nome utente</label>
          <input
            type="text"
            required
            value={nomeUtente}
            onChange={(e) => setNomeUtente(e.target.value)}
            className="input"
          />
        </div>

        <div className="grid-2">
          <div>
            <label className="label">Città</label>
            <select
              value={citta}
              onChange={(e) => setCitta(e.target.value)}
              className="select"
            >
              <option value="Roma">Roma</option>
            </select>
          </div>

          <div>
            <label className="label">Quartiere</label>
            <select
              value={quartiere}
              onChange={(e) => setQuartiere(e.target.value)}
              className="select"
            >
              <option value="">Seleziona quartiere...</option>
              {QUARTIERI_ROMA.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label">Breve descrizione</label>
          <textarea
            maxLength={250}
            placeholder="Racconta che generi ami leggere o in quali fasce orarie preferisci scambiare..."
            value={descrizione}
            onChange={(e) => setDescrizione(e.target.value)}
            className="textarea"
          />
          <div className="char-count">{descrizione.length}/250 caratteri</div>
        </div>

        <button type="submit" className="btn-primary" disabled={occupatoAzione}>
          {salvataggio ? 'Salvataggio...' : 'Salva profilo'}
        </button>
      </form>

      <div
        style={{
          marginTop: '24px',
          paddingTop: '18px',
          borderTop: '1px solid var(--border, #e5e7eb)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontWeight: 600, fontSize: '14px' }}>Elimina profilo</div>
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
            Azione irreversibile: rimuove definitivamente i dati del profilo e la foto associata.
          </div>
        </div>

        {!confermaEliminazione ? (
          <button
            type="button"
            onClick={() => setConfermaEliminazione(true)}
            disabled={occupatoAzione}
            className="btn-compact"
          >
            Elimina profilo
          </button>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={eliminaProfilo}
              disabled={occupatoAzione}
              className="btn-compact"
            >
              {eliminazioneInCorso ? 'Eliminazione...' : 'Conferma eliminazione'}
            </button>
            <button
              type="button"
              onClick={() => setConfermaEliminazione(false)}
              disabled={occupatoAzione}
              className="btn-compact"
            >
              Annulla
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
