import type { Metadata, Viewport } from 'next';
import { Anek_Devanagari, Anek_Latin, Anek_Telugu } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const latin = Anek_Latin({ subsets: ['latin'], variable: '--latin' });
// Fetched by the phone only when the page has letters of that script.
const devanagari = Anek_Devanagari({ subsets: ['devanagari'], variable: '--devanagari', preload: false });
const telugu = Anek_Telugu({ subsets: ['telugu'], variable: '--telugu', preload: false });

const title = 'Baareek: the small print, out loud';
const description = 'Take a photo of a pesticide label. Check the numbers. Hear what it says.';
/** The icon and the image are icon.svg and opengraph-image.png beside this file. */
export const metadata: Metadata = { metadataBase: new URL('https://baareek.vercel.app'), title, description, openGraph: { title, description, siteName: 'Baareek', type: 'website', url: '/' }, twitter: { card: 'summary_large_image' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${latin.variable} ${devanagari.variable} ${telugu.variable}`}>
      <body>{children}</body>
    </html>
  );
}
