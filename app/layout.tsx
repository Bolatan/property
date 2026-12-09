import './globals.css';
import type { Metadata } from 'next';
import { Inter, Fraunces } from 'next/font/google';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  axes: ['opsz'],
});

export const metadata: Metadata = {
  title: 'OiK Investment Limited — Real Estate Investment & Development in Nigeria',
  description:
    'Buy land, homes and investment property across Nigeria with a trusted partner. Transparent, secure and profitable real estate — plus advisory and education through OiK Academy.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`bg-background ${inter.variable} ${fraunces.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
