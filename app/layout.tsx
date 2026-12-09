import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Public_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { FirebaseProvider } from '@/components/FirebaseProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { SiteHeader, SiteFooter } from '@/components/SiteShell';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-plus-jakarta',
});

const publicSans = Public_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-public-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: 'LEGAL SHIELD — India’s 24×7 Digital Legal Assistance & Advocate Network',
  description:
    'Your Legal Shield in Every Situation. Right Legal Assistance. Right Time. Right Guidance. 24×7 emergency legal support, verified advocates, consultations, and documentation across India.',
  openGraph: {
    title: 'LEGAL SHIELD — India’s 24×7 Digital Legal Assistance & Advocate Network',
    description:
      'Connect with Bar Council verified advocates across India for 24×7 urgent legal guidance, police station legal help, consultations, and documentation.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LEGAL SHIELD — India’s 24×7 Digital Legal Assistance & Advocate Network',
    description:
      'Your Legal Shield in Every Situation. Right Legal Assistance. Right Time. Right Guidance.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${publicSans.variable} ${jetbrainsMono.variable}`}
    >
      <body suppressHydrationWarning className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <ErrorBoundary>
          <FirebaseProvider>
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </FirebaseProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
