import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });

export const metadata: Metadata = {
  title: { default: 'xlai: your Excel calculator, on the web', template: '%s · xlai' },
  description: 'Upload the Excel calculator you already trust and get a live, shareable web calculator in minutes. Same results as Excel, checked and shown to you.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <a href="#main" className="no-print" style={{ position: 'absolute', left: '-999px' }}>Skip to content</a>
        {children}
      </body>
    </html>
  );
}
