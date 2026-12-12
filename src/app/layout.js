export const metadata = {
  title: 'Scambio Libri Roma',
  description: 'Piattaforma di scambio libri a mano su Roma',
};

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body
        style={{
          margin: 0,
          fontFamily: 'system-ui, -apple-system, sans-serif',
          backgroundColor: '#f8f7f4',
          color: '#1f2937',
          lineHeight: 1.5,
        }}
      >
        <main style={{ maxWidth: '460px', margin: '48px auto', padding: '0 16px' }}>
          {children}
        </main>
      </body>
    </html>
  );
}
