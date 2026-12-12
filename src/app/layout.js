import Link from 'next/link';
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
            <Link href="/" className="brand">
              Scambio Libri Roma
            </Link>
            <nav className="nav-links">
              <Link href="/" className="nav-link">
                Home
              </Link>
              <Link href="/profilo" className="nav-link">
                Il mio profilo
              </Link>
            </nav>
          </div>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
