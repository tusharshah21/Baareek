import type { Metadata, Viewport } from 'next';
import { Anek_Devanagari, Anek_Latin, Anek_Telugu } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const latin = Anek_Latin({ subsets: ['latin'], variable: '--latin' });
// Fetched by the phone only when the page has letters of that script.
const devanagari = Anek_Devanagari({ subsets: ['devanagari'], variable: '--devanagari', preload: false });
const telugu = Anek_Telugu({ subsets: ['telugu'], variable: '--telugu', preload: false });

export const metadata: Metadata = { title: 'Baareek', description: 'The small print, out loud.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${latin.variable} ${devanagari.variable} ${telugu.variable}`}>
      <body>{children}</body>
    </html>
  );
}
