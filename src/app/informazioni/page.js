'use client';

export default function InformazioniPage() {
  return (
    <div className="lp-page">
      <header className="lp-header">
        <h1>Informazioni</h1>
        <p>Linee guida della community e recapiti utili per Scambio Libri Roma.</p>
      </header>

      <div className="lp-content-col">
        <section className="card" style={{ padding: 24 }}>
          <h2 className="title" style={{ fontSize: 20, marginBottom: 10 }}>
            Regole
          </h2>
          <p className="subtitle" style={{ marginBottom: 14 }}>
            Testo di prova — linee guida essenziali per partecipare agli scambi in modo corretto.
          </p>

          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8, fontSize: 15 }}>
            <li>
              <strong>Condizioni dei libri:</strong> inserisci solo volumi in buono stato e leggibili, indicando con chiarezza edizione, lingua e dettagli principali.
            </li>
            <li>
              <strong>Disponibilità aggiornata:</strong> rimuovi o aggiorna i libri non più disponibili per evitare prenotazioni inutili.
            </li>
            <li>
              <strong>Rispetto e puntualità:</strong> concorda gli scambi con cortesia e rispettando gli orari e i punti di incontro stabiliti.
            </li>
          </ul>
        </section>

        <section className="card" style={{ padding: 24 }}>
          <h2 className="title" style={{ fontSize: 20, marginBottom: 10 }}>
            Contatti
          </h2>
          <p className="subtitle" style={{ marginBottom: 14 }}>
            Testo di prova — riferimenti per segnalazioni, dubbi o proposte sul progetto.
          </p>

          <div className="info-box" style={{ marginBottom: 0 }}>
            <div className="info-row">
              <span className="info-label">Email di riferimento</span>
              <strong>info@scambiolibriroma.it</strong>
            </div>
            <div className="info-row">
              <span className="info-label">Area</span>
              <span>Roma e dintorni</span>
            </div>
            <div className="info-row">
              <span className="info-label">Supporto</span>
              <span>Scrivici per segnalare problemi o suggerire miglioramenti</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
