import type { Metadata } from 'next';
import { Cormorant_Garamond, JetBrains_Mono, Onest } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';
import { AdminShell } from '@/components/admin-shell';

const onest = Onest({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-mono',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin', 'cyrillic'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BozorlikGo — Admin & Dispetcherlik Paneli',
  description:
    'Real-time buyurtmalar dispetcherligi, do‘konlar, katalog, shopper verifikatsiyasi va moliya boshqaruvi.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" className={`${onest.variable} ${jetbrainsMono.variable} ${cormorant.variable}`}>
      <body className="font-sans antialiased">
        <Providers>
          <AdminShell>{children}</AdminShell>
        </Providers>
      </body>
    </html>
  );
}
