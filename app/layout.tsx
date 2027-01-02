import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Fira_Code, Fira_Sans } from 'next/font/google';
import './globals.css';

const firaSans = Fira_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-fira-sans',
  display: 'swap',
});

const firaCode = Fira_Code({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-fira-code',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'AI Expansion Agent — Perencanaan & Eksekusi Ekspansi Brand Lokal',
  description:
    'Aplikasi web B2B SaaS untuk audit kesiapan produk, simulasi harga landed, peringkat reseller, 3 gerbang persetujuan manusia, dan pemantauan sell-through.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${firaSans.variable} ${firaCode.variable}`}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
