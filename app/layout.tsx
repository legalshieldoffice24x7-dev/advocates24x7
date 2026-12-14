import type { Metadata } from 'next';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/public-sans/400.css';
import '@fontsource/public-sans/500.css';
import '@fontsource/public-sans/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { SiteHeader, SiteFooter } from '@/components/SiteShell';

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
    <html lang="en">
      <body suppressHydrationWarning className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <ErrorBoundary>
          <AuthProvider>
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </AuthProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
