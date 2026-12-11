import type { Metadata } from 'next';
import { Cormorant_Garamond, JetBrains_Mono, Onest } from 'next/font/google';
import React from 'react';
import { Providers } from '@/components/Providers';
import './globals.css';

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
  title: 'BozorlikGo — Shaxsiy xaridor xizmati',
  description:
    'Toshkentdagi Korzinka, Makro, Havas va mahalliy do‘konlardan shaxsiy xaridor (Personal Shopper) orqali tez va ishonchli bozorlik.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" className={`${onest.variable} ${jetbrainsMono.variable} ${cormorant.variable}`}>
      <body className="font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
