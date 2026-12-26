import './globals.css';
import type { Metadata } from 'next';
import { Poppins } from 'next/font/google';
import { BackToTopButton } from '@/components/back-to-top-button';
import { TechtrendsWebchat } from '@/components/techtrends-webchat';
import { chatApiBridgeEnabled } from '@/lib/customer-chat-mode';
import { BotpressWebchat } from '@/components/botpress-webchat';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
  fallback: ['Arial', 'sans-serif'],
});

export const metadata: Metadata = {
  title: 'OiK Investment Limited — Real Estate Investment & Development in Nigeria',
  applicationName: 'OiK Investment Limited',
  themeColor: '#e9f7ed',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/oik-icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  description:
    'Buy land, homes and investment property across Nigeria with a trusted partner. Transparent, secure and profitable real estate — plus advisory and education through OiK Academy.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`bg-background ${poppins.variable}`}>
      <body className={`font-sans ${poppins.className}`}>
        {children}
        <BackToTopButton />
        {chatApiBridgeEnabled() ? <TechtrendsWebchat /> : <BotpressWebchat />}
      </body>
    </html>
  );
}
