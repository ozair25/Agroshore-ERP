import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ERPProvider } from '@/lib/erp/store';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: 'Agroshore ERP — Multi-Depot Management System',
  description:
    'Multi-depot agricultural commodity ERP system with unified Admin, Depot, and Sales panels.',
  openGraph: {
    title: 'Agroshore ERP — Multi-Depot Management System',
    description:
      'Multi-depot agricultural commodity ERP system with unified Admin, Depot, and Sales panels.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Agroshore ERP — Multi-Depot Management System',
    description:
      'Multi-depot agricultural commodity ERP system with unified Admin, Depot, and Sales panels.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body
        className="font-sans bg-[#F4F6FA] text-slate-900 antialiased"
        suppressHydrationWarning
      >
        <ERPProvider>{children}</ERPProvider>
      </body>
    </html>
  );
}
