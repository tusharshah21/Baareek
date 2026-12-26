import type { Metadata, Viewport } from 'next';
import { Anek_Latin } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const anek = Anek_Latin({ subsets: ['latin'] });

export const metadata: Metadata = { title: 'Baareek', description: 'The small print, out loud.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={anek.className}>
      <body>{children}</body>
    </html>
  );
}
