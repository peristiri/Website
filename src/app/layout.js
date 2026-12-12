import './globals.css';

export const metadata = {
  title: 'Scambio Libri Roma',
  description: 'Piattaforma di scambio libri a mano su Roma',
};

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>
        <header className="topbar">
          <div className="topbar-inner">
            <span className="brand">Scambio Libri Roma</span>
            <span className="brand-sub">1 libro · 1 gettone</span>
          </div>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
