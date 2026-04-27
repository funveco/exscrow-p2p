import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'exscrow-p2p - P2P Token Exchange',
  description: 'P2P Token Exchange with Escrow',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">
        <nav className="bg-gray-900 border-b border-gray-700 px-6 py-3">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-8">
              <h1 className="text-xl font-bold text-white">exscrow-p2p</h1>
              <div className="flex gap-4">
                <Link href="/request" className="text-gray-300 hover:text-white transition-colors">
                  📤 Request
                </Link>
                <Link href="/admin" className="text-gray-300 hover:text-white transition-colors">
                  ⚙️ Admin
                </Link>
                <Link href="/dashboard" className="text-gray-300 hover:text-white transition-colors">
                  📊 Dashboard
                </Link>
                <Link href="/exchange" className="text-gray-300 hover:text-white transition-colors">
                  🔄 P2P
                </Link>
              </div>
            </div>
          </div>
        </nav>
        <main className="min-h-screen bg-gray-950">
          {children}
        </main>
      </body>
    </html>
  );
}