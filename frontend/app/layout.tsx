import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'JewelAI — Bespoke Jewelry Atelier',
  description: 'AI-driven bespoke ring design. Describe your dream ring and watch it come to life in 3D.',
  keywords: ['jewelry', 'ring designer', 'AI', '3D', 'bespoke'],
  openGraph: {
    title: 'JewelAI — Bespoke Jewelry Atelier',
    description: 'Design your perfect ring with AI.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=DM+Sans:wght@300;400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
