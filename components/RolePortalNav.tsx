'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Shield, Briefcase, Users, Terminal, CalendarClock, GraduationCap } from 'lucide-react';
import { useFirebase } from '@/components/FirebaseProvider';
import { USER_ROLES } from '@/lib/validation';

export function RolePortalNav() {
  const pathname = usePathname();
  const { user, role, isAdmin, isCoordinator, isAdvocate } = useFirebase();

  const roleMeta = USER_ROLES.find((r) => r.value === role) || USER_ROLES[0];

  const items = [
    {
      href: '/sessions',
      label: 'Event Sessions',
      icon: CalendarClock,
      visible: true,
    },
    {
      href: '/academy',
      label: 'Advocates Academy',
      icon: GraduationCap,
      visible: true,
    },
    {
      href: '/dashboard',
      label: 'Client Portal',
      icon: Users,
      visible: true,
    },
    {
      href: '/advocate-portal',
      label: 'Advocate Workspace',
      icon: Briefcase,
      visible: true,
    },
    {
      href: '/operations',
      label: 'Admin Control Room',
      icon: Shield,
      visible: isAdmin || isCoordinator || !user,
    },
    {
      href: '/api-console',
      label: 'API & Automation',
      icon: Terminal,
      visible: true,
    },
  ].filter((item) => item.visible);

  return (
    <div className="bg-slate-900 text-white rounded-xl p-3 sm:px-5 sm:py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </div>

      {user && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          <span className="text-slate-400">Active Role:</span>
          <span className="px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 font-semibold text-white">
            {roleMeta.label}
          </span>
          {isAdvocate && (
            <span className="text-emerald-400 font-medium">Bar Verified</span>
          )}
        </div>
      )}
    </div>
  );
}
