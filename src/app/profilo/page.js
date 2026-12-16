'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';

const BUCKET_AVATAR = 'avatars';

export default function ProfiloPage() {
  const router = useRouter();

  const [utente, setUtente] = useState(null);
  const [controlloAuth, setControlloAuth] = useState(true);

  const [nomeUtente, setNomeUtente] = useState('');
  const [zonaScambio, setZonaScambio] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [fileAvatar, setFileAvatar] = useState(null);

  const [caricamento, setCaricamento] = useState(false);
  const [salvataggio, setSalvataggio] = useState(false);
  const [eliminazioneAccount, setEliminazioneAccount] = useState(false);
  const [confermaEliminazione, setConfermaEliminazione] = useState('');
  const [messaggio, setMessaggio] = useState('');
  const [errore, setErrore] = useState('');

  const caricaProfilo = useCallback(async (userId) => {
    if (!userId) return;
    setCaricamento(true);
    setErrore('');

    try {
      const [{ data: profilo, error: errProfilo }, { data: dettagli, error: errDettagli }] =
        await Promise.all([
          supabase
            .from('profili')
            .select('nome_utente')
            .eq('id', userId)
            .maybeSingle(),
          supabase
            .from('profili_dettagli')
            .select('zona_scambio, bio, avatar_url')
            .eq('id', userId)
            .maybeSingle(),
        ]);

      if (errProfilo) throw errProfilo;
      if (errDettagli) throw errDettagli;

      setNomeUtente(profilo?.nome_utente || '');
      setZonaScambio(dettagli?.zona_scambio || '');
      setBio(dettagli?.bio || '');
      setAvatarUrl(dettagli?.avatar_url || '');
    } catch (err) {
      setErrore(err.message || 'Impossibile caricare i dati del profilo.');
    } finally {
      setCaricamento(false);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const user = session?.user || null;
      setUtente(user);
      setControlloAuth(false);
      if (user) {
        caricaProfilo(user.id);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user || null;
      setUtente(user);
      if (user) {
        caricaProfilo(user.id);
      } else {
        setNomeUtente('');
        setZonaScambio('');
        setBio('');
        setAvatarUrl('');
        setFileAvatar(null);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [caricaProfilo]);

  function estraiPathAvatarDaUrl(url) {
    if (!url) return null;
    const marker = `/storage/v1/object/public/${BUCKET_AVATAR}/`;
    const idx = url.indexOf(marker);
    if (idx === -1) return null;
    const percorso = url.slice(idx + marker.length).split('?')[0];
    return decodeURIComponent(percorso);
  }

  async function caricaNuovoAvatar(userId, file) {
    const estensione = (file.name.split('.').pop() || 'jpg')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    const nomeFile = `${userId}/avatar-${Date.now()}.${estensione || 'jpg'}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET_AVATAR)
      .upload(nomeFile, file, { upsert: true });

    if (uploadError) throw uploadError;

    const { data: publicData } = supabase.storage
      .from(BUCKET_AVATAR)
      .getPublicUrl(nomeFile);

    const vecchioPath = estraiPathAvatarDaUrl(avatarUrl);
    if (vecchioPath && vecchioPath !== nomeFile) {
      await supabase.storage.from(BUCKET_AVATAR).remove([vecchioPath]);
    }

    return publicData?.publicUrl || '';
  }

  async function gestisciRimuoviAvatar() {
    if (!utente || !avatarUrl) return;
    setErrore('');
    setMessaggio('');
    setSalvataggio(true);

    try {
      const vecchioPath = estraiPathAvatarDaUrl(avatarUrl);
      if (vecchioPath) {
        await supabase.storage.from(BUCKET_AVATAR).remove([vecchioPath]);
      }

      const { error: errUpdate } = await supabase
        .from('profili_dettagli')
        .upsert({
          id: utente.id,
          avatar_url: null,
        });

      if (errUpdate) throw errUpdate;

      setAvatarUrl('');
      setFileAvatar(null);
      setMessaggio('Immagine del profilo rimossa.');
      window.dispatchEvent(new Event('profilo-aggiornato'));
    } catch (err) {
      setErrore(err.message || "Impossibile rimuovere l'immagine del profilo.");
    } finally {
      setSalvataggio(false);
    }
  }

  async function gestisciSalvataggio(e) {
    e.preventDefault();
    if (!utente) return;

    setErrore('');
    setMessaggio('');

    const nomePulito = nomeUtente.trim();
    if (!nomePulito) {
      setErrore('Il nome utente è obbligatorio.');
      return;
    }

    setSalvataggio(true);
    try {
      let urlFinaleAvatar = avatarUrl || null;
      if (fileAvatar) {
        urlFinaleAvatar = await caricaNuovoAvatar(utente.id, fileAvatar);
      }

      const { error: errProfilo } = await supabase
        .from('profili')
        .upsert({
          id: utente.id,
          nome_utente: nomePulito,
        });

      if (errProfilo) throw errProfilo;

      const { error: errDettagli } = await supabase
        .from('profili_dettagli')
        .upsert({
          id: utente.id,
          zona_scambio: zonaScambio.trim() || null,
          bio: bio.trim() || null,
          avatar_url: urlFinaleAvatar,
        });

      if (errDettagli) throw errDettagli;

      setAvatarUrl(urlFinaleAvatar || '');
      setFileAvatar(null);
      setMessaggio('Profilo aggiornato con successo.');
      window.dispatchEvent(new Event('profilo-aggiornato'));
    } catch (err) {
      setErrore(err.message || 'Errore durante il salvataggio del profilo.');
    } finally {
      setSalvataggio(false);
    }
  }

  async function gestisciLogout() {
    setErrore('');
    await supabase.auth.signOut();
    router.push('/accedi');
    router.refresh();
  }

  async function gestisciEliminaAccount(e) {
    e.preventDefault();
    if (!utente) return;

    if (confermaEliminazione.trim().toUpperCase() !== 'ELIMINA') {
      setErrore('Scrivi ELIMINA nel campo di conferma per procedere.');
      return;
    }

    setEliminazioneAccount(true);
    setErrore('');

    try {
      const vecchioPath = estraiPathAvatarDaUrl(avatarUrl);
      if (vecchioPath) {
        await supabase.storage.from(BUCKET_AVATAR).remove([vecchioPath]);
      }

      // Se hai una RPC o endpoint dedicato per cancellare l'utente auth.users, chiamalo qui
      await supabase.from('profili_dettagli').delete().eq('id', utente.id);
      await supabase.from('profili').delete().eq('id', utente.id);
      await supabase.auth.signOut();

      router.push('/');
      router.refresh();
    } catch (err) {
      setErrore(err.message || "Impossibile completare l'eliminazione dell'account.");
      setEliminazioneAccount(false);
    }
  }

  if (controlloAuth) {
    return (
      <div className="lp-page">
        <p>Caricamento...</p>
      </div>
    );
  }

  if (!utente) {
    return (
      <div className="lp-page">
        <header className="lp-header">
          <h1>Profilo</h1>
          <p>Personalizza i tuoi dati</p>
        </header>

        <div className="card" style={{ padding: 24 }}>
          <p className="subtitle" style={{ marginBottom: 16 }}>
            Effettua l&apos;accesso per gestire il tuo profilo.
          </p>
          <Link href="/accedi" className="btn-primary" style={{ width: 'auto' }}>
            Accedi
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="lp-page">
      <header
        className="lp-header"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1>Profilo</h1>
          <p>Personalizza i tuoi dati</p>
        </div>

        <button
          type="button"
          onClick={gestisciLogout}
          className="btn-compact"
        >
          Esci
        </button>
      </header>

      {errore && <div className="alert-error">{errore}</div>}
      {messaggio && <div className="alert-success">{messaggio}</div>}

      <div className="lp-content-col">
        <section className="card" style={{ padding: 24 }}>
          {caricamento ? (
            <p>Caricamento dati del profilo...</p>
          ) : (
            <form onSubmit={gestisciSalvataggio} className="lp-form-stack">
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Avatar profilo"
                    className="nav-avatar-img"
                    style={{ width: 64, height: 64 }}
                  />
                ) : (
                  <span
                    className="nav-avatar-placeholder"
                    style={{ width: 64, height: 64, fontSize: 22 }}
                  >
                    {(nomeUtente.trim().charAt(0) || '?').toUpperCase()}
                  </span>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label htmlFor="avatar-file" className="label" style={{ marginBottom: 0 }}>
                    Immagine profilo
                  </label>
                  <input
                    id="avatar-file"
                    type="file"
                    accept="image/*"
                    onChange={(e) => setFileAvatar(e.target.files?.[0] || null)}
                  />
                  {avatarUrl && (
                    <div>
                      <button
                        type="button"
                        onClick={gestisciRimuoviAvatar}
                        disabled={salvataggio}
                        className="btn-compact"
                      >
                        Rimuovi foto
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="nome-utente" className="label">
                  Nome utente *
                </label>
                <input
                  id="nome-utente"
                  type="text"
                  required
                  value={nomeUtente}
                  onChange={(e) => setNomeUtente(e.target.value)}
                  placeholder="Es. Marco_Roma"
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="zona-scambio" className="label">
                  Zona di scambio a Roma
                </label>
                <input
                  id="zona-scambio"
                  type="text"
                  value={zonaScambio}
                  onChange={(e) => setZonaScambio(e.target.value)}
                  placeholder="Es. San Giovanni, Tuscolana, Monti..."
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="bio-profilo" className="label">
                  Bio / Note di lettura
                </label>
                <textarea
                  id="bio-profilo"
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Qualche riga sui generi che preferisci o sulle tue abitudini di scambio..."
                  className="field-input"
                />
              </div>

              <button
                type="submit"
                disabled={salvataggio}
                className="btn-primary"
                style={{ width: 'auto' }}
              >
                {salvataggio ? 'Salvataggio...' : 'Salva modifiche'}
              </button>
            </form>
          )}
        </section>

        <section className="card" style={{ padding: 24, borderColor: 'var(--status-booked)' }}>
          <h2 className="title" style={{ fontSize: 18, marginBottom: 8 }}>
            Eliminazione account
          </h2>
          <p className="subtitle" style={{ marginBottom: 16 }}>
            Azione irreversibile: rimuoverà i dati del tuo profilo e terminerà la sessione.
          </p>

          <form onSubmit={gestisciEliminaAccount} className="lp-form-stack">
            <div>
              <label htmlFor="conferma-elimina" className="label">
                Digita <strong>ELIMINA</strong> per confermare
              </label>
              <input
                id="conferma-elimina"
                type="text"
                value={confermaEliminazione}
                onChange={(e) => setConfermaEliminazione(e.target.value)}
                placeholder="ELIMINA"
                className="field-input"
              />
            </div>

            <button
              type="submit"
              disabled={eliminazioneAccount}
              className="btn-compact"
              style={{ alignSelf: 'flex-start' }}
            >
              {eliminazioneAccount ? 'Eliminazione in corso...' : 'Elimina account'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
