'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, PhoneCall, MessageCircle } from 'lucide-react';
import { buildWhatsAppDeepLink } from '@/lib/whatsapp-config';

const PRIMARY_NAV = [
  { label: 'Home', href: '/' },
  { label: 'Services', href: '/services' },
  { label: 'Advocates', href: '/advocates' },
  { label: 'Consult', href: '/consult' },
  { label: 'Knowledge', href: '/knowledge' },
  { label: 'NRI Desk', href: '/nri-desk' },
  { label: 'Portal', href: '/dashboard' },
  { label: 'Advocates Academy', href: '/academy' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-6">
        {/* Zone 1: Single text element wordmark */}
        <Link
          href="/"
          className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
        >
          LEGAL SHIELD
        </Link>

        {/* Zone 2: Concise single-line text navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-3.5 lg:gap-5 text-xs lg:text-sm font-medium text-slate-600"
        >
          {PRIMARY_NAV.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== '/' && pathname?.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap shrink-0 transition-colors duration-150 pb-0.5 ${
                  active
                    ? 'text-slate-950 border-b border-slate-950'
                    : 'hover:text-slate-950'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/emergency"
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Urgent Help
          </Link>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/police-assistance"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Police Station Help
          </Link>
          <Link
            href="/documentation"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Legal Documentation
          </Link>
          <Link
            href="/ai-assistant"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Legal Shield AI
          </Link>
          <Link
            href="/sessions"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Pre-Portal Event Sessions
          </Link>
          <Link
            href="/advocate-portal"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Advocate Workspace
          </Link>
          <Link
            href="/operations"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Operations Control Room
          </Link>
          <Link
            href="/api-console"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            API & Automation Hub
          </Link>
          <Link
            href="/emergency"
            onClick={() => setMobileOpen(false)}
            className="mt-2 flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg"
          >
            <PhoneCall className="w-4 h-4" />
            Get Urgent Legal Help – 24×7
          </Link>
          <a
            href={buildWhatsAppDeepLink('general')}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileOpen(false)}
            aria-label="WhatsApp 24x7 Legal Desk"
            className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </a>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-4">
            <p className="font-display text-lg font-bold tracking-tight text-white">
              LEGAL SHIELD
            </p>
            <p className="text-sm text-slate-300 max-w-md leading-relaxed">
              Your Legal Shield in Every Situation. Right Legal Assistance. Right
              Time. Right Guidance.
            </p>
            <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-2 text-xs text-slate-300 leading-relaxed">
              <p className="font-semibold text-white">
                Statutory & Independent Platform Disclosure
              </p>
              <p>
                LEGAL SHIELD is an independent privately operated legal services
                platform. It is not a Government website, police authority, court,
                or emergency response agency.
              </p>
              <p>
                For immediate threats to life, safety, or active crime anywhere in
                India, dial <strong className="text-white">112</strong> (National
                Emergency Number). For cyber financial fraud, dial{' '}
                <strong className="text-white">1930</strong>.
              </p>
              <div className="pt-2 border-t border-slate-800 flex items-center gap-3">
                <a
                  href={buildWhatsAppDeepLink('general')}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Connect via WhatsApp"
                  title="Connect via WhatsApp"
                  className="inline-flex items-center gap-2 font-semibold text-emerald-400 hover:text-emerald-300"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white">Core Verticals</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link href="/emergency" className="hover:text-white transition-colors">
                  24×7 Emergency Assistance
                </Link>
              </li>
              <li>
                <Link href="/police-assistance" className="hover:text-white transition-colors">
                  Police Station Legal Help
                </Link>
              </li>
              <li>
                <Link href="/verticals/civil-property" className="hover:text-white transition-colors">
                  Civil & Property Services
                </Link>
              </li>
              <li>
                <Link href="/verticals/family-personal" className="hover:text-white transition-colors">
                  Family & Personal Services
                </Link>
              </li>
              <li>
                <Link href="/verticals/corporate-business" className="hover:text-white transition-colors">
                  Corporate & Business Law
                </Link>
              </li>
              <li>
                <Link href="/documentation" className="hover:text-white transition-colors">
                  Documentation & Drafting
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white">Platform & Portals</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link href="/advocates" className="hover:text-white transition-colors">
                  All-India Advocate Network
                </Link>
              </li>
              <li>
                <Link href="/advocates/enroll" className="hover:text-white transition-colors">
                  Advocate Enrolment Form
                </Link>
              </li>
              <li>
                <Link href="/advocate-portal" className="hover:text-white transition-colors">
                  Verified Advocate Workspace
                </Link>
              </li>
              <li>
                <Link href="/academy" className="hover:text-white transition-colors">
                  Advocates Academy
                </Link>
              </li>
              <li>
                <Link href="/consult" className="hover:text-white transition-colors">
                  Book Consultation
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-white transition-colors">
                  Complete Services Directory
                </Link>
              </li>
              <li>
                <Link href="/knowledge" className="hover:text-white transition-colors">
                  Legal Knowledge Centre
                </Link>
              </li>
              <li>
                <Link href="/ai-assistant" className="hover:text-white transition-colors">
                  LEGAL SHIELD AI
                </Link>
              </li>
              <li>
                <Link href="/sessions" className="hover:text-white transition-colors">
                  Pre-Portal Event Sessions
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-white transition-colors">
                  Client Case Dashboard
                </Link>
              </li>
              <li>
                <Link href="/nri-desk" className="hover:text-white transition-colors">
                  NRI Legal Assistance Desk
                </Link>
              </li>
              <li>
                <Link href="/operations" className="hover:text-white transition-colors">
                  24×7 Operations Control Room
                </Link>
              </li>
              <li>
                <Link href="/api-console" className="hover:text-white transition-colors">
                  REST API & Automation Hub
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            All advocate participation and legal services operate in compliance with
            applicable Indian laws and Bar Council of India Rules. No solicitation,
            referral commissions, or outcome guarantees.
          </p>
          <p className="whitespace-nowrap shrink-0">
            © {new Date().getFullYear()} LEGAL SHIELD India
          </p>
        </div>
      </div>

      {/* Persistent Global WhatsApp Icon Action */}
      <a
        href={buildWhatsAppDeepLink('general')}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        title="Chat on WhatsApp"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg border border-emerald-500 transition-colors"
      >
        <MessageCircle className="w-6 h-6" />
      </a>
    </footer>
  );
}
