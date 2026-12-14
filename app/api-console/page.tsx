'use client';

import React, { useState } from 'react';
import {
  Terminal,
  Play,
  ShieldCheck,
  Zap,
  Lock,
  Database,
  CheckCircle2,
} from 'lucide-react';
import { RolePortalNav } from '@/components/RolePortalNav';
import { useAuth } from '@/components/AuthProvider';
import { EMERGENCY_ISSUE_TYPES } from '@/lib/legal-data';

interface ApiEndpointSpec {
  id: string;
  method: 'GET' | 'POST';
  path: string;
  authRequired: boolean;
  summary: string;
  defaultQueryOrBody: string;
}

const API_ENDPOINTS: ApiEndpointSpec[] = [
  {
    id: 'health',
    method: 'GET',
    path: '/api/v1/health',
    authRequired: false,
    summary: 'Live operational readiness, vertical counts, and duty advocate totals.',
    defaultQueryOrBody: '',
  },
  {
    id: 'advocates',
    method: 'GET',
    path: '/api/v1/advocates?availableNow=true',
    authRequired: false,
    summary:
      'Filter Bar Council verified advocates by city, state, practiceArea, language, and duty status.',
    defaultQueryOrBody: '',
  },
  {
    id: 'cases_get',
    method: 'GET',
    path: '/api/v1/cases',
    authRequired: true,
    summary:
      'Fetch authenticated user emergency cases enforced by HMAC-SHA256 Bearer token and server-side RBAC.',
    defaultQueryOrBody: '',
  },
  {
    id: 'consult_get',
    method: 'GET',
    path: '/api/v1/consultations',
    authRequired: true,
    summary: 'Fetch scheduled legal consultations for the authenticated caller.',
    defaultQueryOrBody: '',
  },
  {
    id: 'dispatch_post',
    method: 'POST',
    path: '/api/v1/automation/dispatch',
    authRequired: true,
    summary:
      'Run the Automated Dispatch & Jurisdiction Matching engine to score duty advocates and calculate SLA window.',
    defaultQueryOrBody: JSON.stringify(
      {
        issueType: EMERGENCY_ISSUE_TYPES[1],
        city: 'New Delhi',
        state: 'Delhi',
        preferredLanguage: 'Hindi',
        apply: false,
      },
      null,
      2
    ),
  },
  {
    id: 'sessions_get',
    method: 'GET',
    path: '/api/v1/sessions',
    authRequired: false,
    summary:
      'List live/upcoming Legal Shield pre-portal Event Sessions (plus authenticated caller registrations).',
    defaultQueryOrBody: '',
  },
  {
    id: 'sessions_post',
    method: 'POST',
    path: '/api/v1/sessions',
    authRequired: true,
    summary:
      'Register and check in for an Event Session before Portal Setup (generates LS-SES reference).',
    defaultQueryOrBody: JSON.stringify(
      {
        action: 'register',
        sessionId: 'ses_citizen_onboarding',
        attendanceMode: 'Online',
        portalIntent: 'Client Portal',
        checkInStatus: 'CHECKED_IN',
      },
      null,
      2
    ),
  },
  {
    id: 'academy_get',
    method: 'GET',
    path: '/api/v1/academy',
    authRequired: false,
    summary:
      'List Advocates Academy practical sessions (Ex-Judicial Officers & Senior Advocates) plus Advocate-only enrollments.',
    defaultQueryOrBody: '',
  },
  {
    id: 'academy_post',
    method: 'POST',
    path: '/api/v1/academy',
    authRequired: true,
    summary:
      'Enroll a Bar Council verified Advocate into an Advocates Academy Online Live or Offline Classroom session.',
    defaultQueryOrBody: JSON.stringify(
      {
        action: 'enroll',
        sessionId: 'acad_sc_slp_drafting',
        barCouncilId: 'D/2418/2014',
        stateBarCouncil: 'Bar Council of Delhi',
        practiceCity: 'New Delhi',
        attendanceMode: 'Online Live',
      },
      null,
      2
    ),
  },
  {
    id: 'whatsapp_get',
    method: 'GET',
    path: '/api/v1/whatsapp',
    authRequired: false,
    summary:
      'Retrieve active LEGAL SHIELD 24x7 WhatsApp Legal Desk configuration and contextual intake links.',
    defaultQueryOrBody: '',
  },
  {
    id: 'whatsapp_post',
    method: 'POST',
    path: '/api/v1/whatsapp',
    authRequired: false,
    summary:
      'Generate a verified contextual WhatsApp handoff link (or trigger Cloud API dispatch when bearer-authenticated).',
    defaultQueryOrBody: JSON.stringify(
      {
        context: 'emergency',
        issueType: 'Police Station Assistance',
        city: 'New Delhi',
        state: 'Delhi',
        preferredLanguage: 'Hindi',
        customNote: 'Urgent legal consultation required regarding police notice.',
      },
      null,
      2
    ),
  },
];

export default function ApiConsolePage() {
  const { user, openSignInModal, getIdToken } = useAuth();

  const [selectedId, setSelectedId] = useState<string>(API_ENDPOINTS[0].id);
  const [requestBody, setRequestBody] = useState<string>('');
  const [running, setRunning] = useState(false);
  const [responseStatus, setResponseStatus] = useState<number | null>(null);
  const [responseOutput, setResponseOutput] = useState<string>(
    '// Select an endpoint and click "Execute API Request" to inspect live server JSON output.'
  );

  const selectedSpec =
    API_ENDPOINTS.find((ep) => ep.id === selectedId) || API_ENDPOINTS[0];

  const handleSelectEndpoint = (spec: ApiEndpointSpec) => {
    setSelectedId(spec.id);
    setRequestBody(spec.defaultQueryOrBody);
    setResponseStatus(null);
  };

  const handleRunEndpoint = async () => {
    setRunning(true);
    setResponseStatus(null);
    try {
      const headers: Record<string, string> = {};
      if (selectedSpec.authRequired) {
        let token = await getIdToken();
        if (!user || !token) {
          const authRes = await openSignInModal({
            promptMessage:
              'Sign in to attach a verified Bearer session token for protected REST API testing.',
          });
          token = authRes?.token || null;
        }
        if (!token) {
          setResponseStatus(401);
          setResponseOutput(
            JSON.stringify(
              { error: 'Please sign in to attach a verified Bearer session token.' },
              null,
              2
            )
          );
          setRunning(false);
          return;
        }
        headers.Authorization = `Bearer ${token}`;
      }

      if (selectedSpec.method === 'POST') {
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(selectedSpec.path, {
        method: selectedSpec.method,
        headers,
        body: selectedSpec.method === 'POST' ? requestBody : undefined,
      });

      setResponseStatus(res.status);
      const json = await res.json();
      setResponseOutput(JSON.stringify(json, null, 2));
    } catch (err) {
      setResponseOutput(
        JSON.stringify(
          { error: err instanceof Error ? err.message : 'Request failed' },
          null,
          2
        )
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <RolePortalNav />

      <div className="space-y-2 pb-5 border-b border-slate-200">
        <p className="text-xs font-semibold text-slate-500">
          Full-Stack REST API · Token Verification · Automated Dispatch Engine
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-950">
          LEGAL SHIELD API & Automation Console
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          Test live REST endpoints backed by HMAC-SHA256 Bearer token verification, server-side
          role-based access control, SSRF-hardened webhook signing, and deterministic advocate
          dispatch automation.
        </p>
      </div>

      {/* Security & Architecture Guarantees */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1.5">
          <Lock className="w-4 h-4 text-slate-900" />
          <p className="text-xs font-bold text-slate-950">HMAC Token Verification</p>
          <p className="text-xs text-slate-600">
            Backend verifies HMAC-SHA256 session signatures and timing-safe credentials per request.
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1.5">
          <Database className="w-4 h-4 text-slate-900" />
          <p className="text-xs font-bold text-slate-950">Zero-Trust RBAC Enforcement</p>
          <p className="text-xs text-slate-600">
            Four authoritative roles (Client, Advocate, Coordinator, Admin) enforced server-side.
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1.5">
          <Zap className="w-4 h-4 text-red-700" />
          <p className="text-xs font-bold text-slate-950">Auto-Dispatch Scoring</p>
          <p className="text-xs text-slate-600">
            Matches on-duty Bar-verified advocates by jurisdiction, language, and urgent SLA tier.
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <p className="text-xs font-bold text-slate-950">SSRF & HMAC Webhooks</p>
          <p className="text-xs text-slate-600">
            Blocks private/local IP targets and signs outbound notifications with SHA-256 HMAC.
          </p>
        </div>
      </div>

      {/* Interactive Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-950">Available v1 Endpoints</h2>
          {API_ENDPOINTS.map((ep) => {
            const active = ep.id === selectedSpec.id;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => handleSelectEndpoint(ep)}
                className={`w-full text-left p-4 rounded-xl border space-y-1.5 transition-colors ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold">
                    {ep.method} {ep.path}
                  </span>
                  <span className="text-[11px] opacity-80">
                    {ep.authRequired ? 'Bearer Auth' : 'Public'}
                  </span>
                </div>
                <p className="text-xs opacity-80 leading-relaxed">{ep.summary}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 p-6 rounded-xl bg-white border border-slate-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="space-y-0.5">
              <p className="text-xs font-mono font-bold text-slate-950 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-slate-700" />
                {selectedSpec.method} {selectedSpec.path}
              </p>
              <p className="text-xs text-slate-600">{selectedSpec.summary}</p>
            </div>
            <button
              type="button"
              onClick={handleRunEndpoint}
              disabled={running}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg shrink-0 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {running ? 'Running...' : 'Execute API Request'}
            </button>
          </div>

          {selectedSpec.method === 'POST' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                JSON Request Payload
              </label>
              <textarea
                rows={7}
                value={requestBody}
                onChange={(e) => setRequestBody(e.target.value)}
                className="w-full p-3 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900">Server Response</span>
              {responseStatus !== null && (
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  HTTP {responseStatus}
                </span>
              )}
            </div>
            <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto max-h-80 leading-relaxed">
              {responseOutput}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
