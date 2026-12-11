import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, JetBrains_Mono, Onest } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/Providers';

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
  title: 'BozorlikGo Shopper',
  description: 'Personal Shopper & Courier PWA for BozorlikGo',
  applicationName: 'BozorlikGo Shopper',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'BozorlikGo Shopper',
  },
  icons: {
    icon: '/icons/icon-192.svg',
    apple: '/icons/icon-192.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#0B0C0F',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" className={`${onest.variable} ${jetbrainsMono.variable} ${cormorant.variable}`}>
      <body
        className="min-h-screen bg-surface-canvas font-sans text-brand-700 antialiased"
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
