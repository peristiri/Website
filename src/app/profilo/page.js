'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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

export default function ProfiloPage() {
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

    const estensione = file.name.split('.').pop();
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

  if (caricamento) {
    return <p style={{ textAlign: 'center', color: 'var(--muted)' }}>Caricamento profilo...</p>;
  }

  if (!userId) {
    return (
      <div className="card">
        <h1 className="title">Accesso richiesto</h1>
        <p className="subtitle">Devi effettuare l&apos;accesso per visualizzare e modificare il tuo profilo.</p>
        <Link href="/accedi" className="btn-primary">
          Vai al login
        </Link>
      </div>
    );
  }

  return (
    <div className="card">
      <h1 className="title">Il mio profilo</h1>
      <p className="subtitle">Personalizza i tuoi dati per gli scambi a mano.</p>

      {errore && <div className="alert-error">{errore}</div>}
      {messaggio && <div className="alert-success">{messaggio}</div>}

      <div className="avatar-section">
        {avatarUrl ? (
          <img src={avatarUrl} alt={nomeUtente} className="avatar-img" />
        ) : (
          <div className="avatar-placeholder">
            {nomeUtente?.charAt(0).toUpperCase() || '?'}
          </div>
        )}
        <div>
          <label className="label" htmlFor="avatar-input" style={{ marginBottom: '4px' }}>
            Immagine profilo
          </label>
          <input
            id="avatar-input"
            type="file"
            accept="image/*"
            onChange={caricaAvatar}
            disabled={uploadInCorso}
            style={{ fontSize: '13px' }}
          />
          <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>
            {uploadInCorso ? 'Caricamento in corso...' : 'JPG, PNG o WebP (max 2 MB)'}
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

        <button type="submit" className="btn-primary" disabled={salvataggio}>
          {salvataggio ? 'Salvataggio...' : 'Salva profilo'}
        </button>
      </form>
    </div>
  );
}
