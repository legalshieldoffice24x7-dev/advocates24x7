import Link from 'next/link';
import { ShieldAlert, ArrowLeft, PhoneCall } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-6">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-slate-900 text-white mx-auto">
        <ShieldAlert className="w-7 h-7" />
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          404 · Page Not Found
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">
          This Legal Shield Page Could Not Be Located
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
          The route you requested may have moved or is unavailable. Return to the main portal or
          reach our 24×7 Emergency Legal Desk immediately.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>
        <Link
          href="/emergency"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-700 text-white text-sm font-semibold hover:bg-red-800 transition-colors"
        >
          <PhoneCall className="w-4 h-4" />
          24×7 Emergency Legal Desk
        </Link>
      </div>
    </div>
  );
}
