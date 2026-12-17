'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LogIn,
  LogOut,
  PhoneCall,
  Calendar,
  FileText,
  MessageSquare,
  Bell,
  Receipt,
  CheckCircle2,
  ArrowRight,
  Send,
  UserPlus,
  AlertCircle,
} from 'lucide-react';
import { AuthUser, useAuth } from '@/components/AuthProvider';
import { RolePortalNav } from '@/components/RolePortalNav';
import { PrePortalSessionGate } from '@/components/PrePortalSessionGate';
import { LANGUAGES_SUPPORTED } from '@/lib/legal-data';

interface EmergencyRecord {
  id: string;
  caseRef: string;
  issueType: string;
  city: string;
  state: string;
  status: string;
  assignedAdvocateName: string;
  estimatedResponseWindow: string;
  callbackRequested: boolean;
  createdLabel: string;
}

interface ConsultationRecord {
  id: string;
  caseRef: string;
  advocateName: string;
  legalProblem: string;
  practiceArea: string;
  consultationMode: string;
  slotDate: string;
  slotTime: string;
  feeAmount: number;
  status: string;
}

interface DocumentRecord {
  id: string;
  caseRef: string;
  documentType: string;
  title: string;
  status: string;
  assignedAdvocateName: string;
  supportingFileNames: string[];
}

interface AiEnquiryRecord {
  id: string;
  caseEnquiryId: string;
  legalCategory: string;
  urgency: string;
  userQuery: string;
  summary: string;
}

export default function ClientDashboardPage() {
  const {
    user,
    authReady,
    isAdmin,
    setAuthenticatedSession,
    signOut,
    getIdToken,
  } = useAuth();

  // Inline Client Portal Sign-In / Create Account state (shown when unauthenticated)
  const [clientAuthTab, setClientAuthTab] = useState<'login' | 'register'>('login');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientLanguage, setClientLanguage] = useState('English');
  const [clientPassword, setClientPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authFormError, setAuthFormError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    'overview' | 'emergency' | 'consultations' | 'documents' | 'ai'
  >('overview');

  const [emergencies, setEmergencies] = useState<EmergencyRecord[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRecord[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [aiEnquiries, setAiEnquiries] = useState<AiEnquiryRecord[]>([]);

  const [selectedEmergencyId, setSelectedEmergencyId] = useState<string | null>(null);
  const [caseMsgText, setCaseMsgText] = useState('');
  const [caseMessages, setCaseMessages] = useState<
    { id: string; senderName: string; senderRole: string; body: string }[]
  >([]);

  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const uid = user?.uid;

  const handleClientPortalAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFormError(null);
    setAuthSubmitting(true);
    try {
      const payload =
        clientAuthTab === 'register'
          ? {
              action: 'register',
              displayName: clientName.trim(),
              email: clientEmail.trim(),
              preferredLanguage: clientLanguage,
              password: clientPassword,
            }
          : {
              action: 'login',
              email: clientEmail.trim(),
              password: clientPassword,
            };

      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.token || !data.user) {
        setAuthFormError(data.error || 'Unable to authenticate client account.');
        return;
      }
      setAuthenticatedSession(data.user as AuthUser, String(data.token));
      setClientPassword('');
    } catch (err) {
      setAuthFormError(
        err instanceof Error ? err.message : 'Unable to reach authentication service.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const fetchDashboardData = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };

    const [emgRes, conRes, docRes, aiRes] = await Promise.all([
      fetch('/api/v1/cases', { headers, cache: 'no-store' }),
      fetch('/api/v1/consultations', { headers, cache: 'no-store' }),
      fetch('/api/v1/documents', { headers, cache: 'no-store' }),
      fetch('/api/v1/ai-enquiries', { headers, cache: 'no-store' }),
    ]);

    if (emgRes.ok) {
      const emgJson = await emgRes.json();
      const list: EmergencyRecord[] = (emgJson.cases || []).map(
        (data: Record<string, unknown>) => ({
          id: String(data.caseRef || data.id),
          caseRef: String(data.caseRef || data.id),
          issueType: String(data.issueType || ''),
          city: String(data.city || ''),
          state: String(data.state || ''),
          status: String(data.status || 'REQUEST RECEIVED'),
          assignedAdvocateName: String(data.assignedAdvocateName || ''),
          estimatedResponseWindow: String(data.estimatedResponseWindow || ''),
          callbackRequested: Boolean(data.callbackRequested),
          createdLabel: data.createdAt
            ? new Date(String(data.createdAt)).toLocaleDateString('en-IN')
            : new Date().toLocaleDateString('en-IN'),
        })
      );
      setEmergencies(list);
      setSelectedEmergencyId((prev) => prev || (list.length > 0 ? list[0].id : null));
    }

    if (conRes.ok) {
      const conJson = await conRes.json();
      setConsultations(
        (conJson.consultations || []).map((data: Record<string, unknown>) => ({
          id: String(data.caseRef || data.id),
          caseRef: String(data.caseRef || data.id),
          advocateName: String(data.advocateName || ''),
          legalProblem: String(data.legalProblem || ''),
          practiceArea: String(data.practiceArea || ''),
          consultationMode: String(data.consultationMode || ''),
          slotDate: String(data.slotDate || ''),
          slotTime: String(data.slotTime || ''),
          feeAmount: Number(data.feeAmount || 0),
          status: String(data.status || 'CONFIRMED'),
        }))
      );
    }

    if (docRes.ok) {
      const docJson = await docRes.json();
      setDocuments(
        (docJson.documents || []).map((data: Record<string, unknown>) => ({
          id: String(data.caseRef || data.id),
          caseRef: String(data.caseRef || data.id),
          documentType: String(data.documentType || ''),
          title: String(data.title || ''),
          status: String(data.status || 'SUBMITTED'),
          assignedAdvocateName: String(data.assignedAdvocateName || ''),
          supportingFileNames: Array.isArray(data.supportingFileNames)
            ? data.supportingFileNames.map(String)
            : [],
        }))
      );
    }

    if (aiRes.ok) {
      const aiJson = await aiRes.json();
      setAiEnquiries(
        (aiJson.enquiries || []).map((data: Record<string, unknown>) => ({
          id: String(data.caseEnquiryId || data.id),
          caseEnquiryId: String(data.caseEnquiryId || data.id),
          legalCategory: String(data.legalCategory || ''),
          urgency: String(data.urgency || ''),
          userQuery: String(data.userQuery || ''),
          summary: String(data.summary || ''),
        }))
      );
    }
  }, [getIdToken]);

  useEffect(() => {
    if (!authReady || !uid || !user?.emailVerified) return;
    const initTimer = setTimeout(() => {
      void fetchDashboardData();
    }, 0);
    const timer = setInterval(fetchDashboardData, 10000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [authReady, uid, user?.emailVerified, fetchDashboardData]);

  const fetchCaseMessages = useCallback(async () => {
    if (!selectedEmergencyId) return;
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch(
      `/api/v1/cases?caseRef=${encodeURIComponent(selectedEmergencyId)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      }
    );
    if (!res.ok) return;
    const data = await res.json();
    const msgs = data.caseItem?.messages || [];
    setCaseMessages(
      msgs.map((m: Record<string, unknown>) => ({
        id: String(m.id || ''),
        senderName: String(m.senderName || ''),
        senderRole: String(m.senderRole || 'client'),
        body: String(m.body || ''),
      }))
    );
  }, [selectedEmergencyId, getIdToken]);

  useEffect(() => {
    if (!authReady || !uid || !selectedEmergencyId) return;
    const initTimer = setTimeout(() => {
      void fetchCaseMessages();
    }, 0);
    const timer = setInterval(fetchCaseMessages, 8000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [authReady, uid, selectedEmergencyId, fetchCaseMessages]);

  const handleCancelConsultation = async (conId: string) => {
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch('/api/v1/consultations', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ caseRef: conId, status: 'CANCELLED' }),
    });
    if (res.ok) {
      await fetchDashboardData();
    }
  };

  const handleRescheduleConsultation = async (conId: string) => {
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch('/api/v1/consultations', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        caseRef: conId,
        slotDate: 'Next Available Slot',
        slotTime: '11:30 AM',
        status: 'RESCHEDULED',
      }),
    });
    if (res.ok) {
      await fetchDashboardData();
    }
  };

  const handleSendCaseMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !selectedEmergencyId || !caseMsgText.trim()) return;
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch('/api/v1/cases', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        caseRef: selectedEmergencyId,
        action: 'add_message',
        senderName: user?.displayName || 'Client',
        body: caseMsgText.trim(),
      }),
    });
    if (res.ok) {
      setCaseMsgText('');
      await fetchCaseMessages();
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-slate-600">
        Loading Client Case Portal...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <RolePortalNav />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 p-8 rounded-xl bg-white border border-slate-200 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">
                Confidential Client Case Management Portal
              </p>
              <h1 className="text-3xl font-bold text-slate-950">
                Access Your Private Legal Case Records
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Create a client account or sign in securely to view your Emergency Assistance
                History, scheduled consultations, assigned advocate details, document drafting
                requests, receipts, and protected case communications.
              </p>
            </div>
            <ul className="space-y-2 text-xs text-slate-700 pt-2">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                Track 24×7 Emergency Case IDs and live Operations Control Room updates
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                Manage consultation bookings, reschedules, and fee receipts
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                Review uploaded legal draft records and saved Legal Shield AI triage briefs
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6 p-8 rounded-xl bg-white border border-slate-200 space-y-5">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setClientAuthTab('login');
                  setAuthFormError(null);
                }}
                className={`py-2.5 rounded-md transition-colors ${
                  clientAuthTab === 'login'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Client Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setClientAuthTab('register');
                  setAuthFormError(null);
                }}
                className={`py-2.5 rounded-md transition-colors ${
                  clientAuthTab === 'register'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Create Client Account
              </button>
            </div>

            <form onSubmit={handleClientPortalAuth} className="space-y-4">
              {clientAuthTab === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-800">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="e.g., Rohan Verma"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-800">
                      Preferred Language
                    </label>
                    <select
                      value={clientLanguage}
                      onChange={(e) => setClientLanguage(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                    >
                      {LANGUAGES_SUPPORTED.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Password {clientAuthTab === 'register' ? '(min 8 chars)' : ''} *
                </label>
                <input
                  type="password"
                  required
                  minLength={clientAuthTab === 'register' ? 8 : 1}
                  value={clientPassword}
                  onChange={(e) => setClientPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              {authFormError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{authFormError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
              >
                {clientAuthTab === 'register' ? (
                  <UserPlus className="w-4 h-4" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                {authSubmitting
                  ? 'Verifying...'
                  : clientAuthTab === 'register'
                  ? 'Create Client Account & Enter Portal'
                  : 'Sign In to Client Portal'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <RolePortalNav />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-500">
            Client Case Management Dashboard · {user.email}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950">
            Welcome, {user.displayName || 'Client'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <Link
              href="/operations"
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
            >
              Open 24×7 Operations Control Room
            </Link>
          )}
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold rounded-lg"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Pre-Portal Event Session Gate before Portal Setup */}
      <PrePortalSessionGate portalIntent="Client Portal">
        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
            <p className="text-xs text-slate-500">Emergency Cases</p>
            <p className="text-2xl font-bold text-slate-950 tabular-nums">
              {emergencies.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
            <p className="text-xs text-slate-500">Scheduled Consultations</p>
            <p className="text-2xl font-bold text-slate-950 tabular-nums">
              {consultations.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
            <p className="text-xs text-slate-500">Drafting Requests</p>
            <p className="text-2xl font-bold text-slate-950 tabular-nums">
              {documents.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
            <p className="text-xs text-slate-500">Saved AI Triage Records</p>
            <p className="text-2xl font-bold text-slate-950 tabular-nums">
              {aiEnquiries.length}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'overview', label: 'Overview & Notifications' },
            { id: 'emergency', label: 'Emergency History & Messages' },
            { id: 'consultations', label: 'My Appointments & Receipts' },
            { id: 'documents', label: 'Documentation & Files' },
            { id: 'ai', label: 'Saved Legal Shield AI' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
                <h2 className="text-base font-bold text-slate-950 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-slate-700" />
                  Recent Case Notifications & Status Updates
                </h2>
                {emergencies.length === 0 &&
                consultations.length === 0 &&
                documents.length === 0 ? (
                  <div className="space-y-3 text-sm text-slate-600">
                    <p>No active legal requests or bookings recorded under this account yet.</p>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href="/consult"
                        className="px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
                      >
                        Book Advocate Consultation
                      </Link>
                      <Link
                        href="/emergency"
                        className="px-3.5 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg"
                      >
                        24×7 Emergency Assistance
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {emergencies.slice(0, 3).map((e) => (
                      <div key={e.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {e.caseRef} · {e.issueType}
                          </p>
                          <p className="text-slate-600">
                            {e.city}, {e.state}
                            {e.assignedAdvocateName ? ` · Assigned: ${e.assignedAdvocateName}` : ''}
                          </p>
                        </div>
                        <span className="font-semibold text-red-700 shrink-0">{e.status}</span>
                      </div>
                    ))}
                    {consultations.slice(0, 3).map((c) => (
                      <div key={c.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {c.caseRef} · {c.advocateName}
                          </p>
                          <p className="text-slate-600">
                            {c.slotDate} at {c.slotTime} · {c.consultationMode}
                          </p>
                        </div>
                        <span className="font-semibold text-slate-900 shrink-0">{c.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
                <h2 className="text-base font-bold text-slate-950">
                  Service Administration Feedback
                </h2>
                <p className="text-xs text-slate-600">
                  Share confidential feedback on platform coordination, response clarity, or document
                  workflow administration.
                </p>
                {feedbackSent ? (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Thank you. Your administrative feedback has been recorded.</span>
                  </div>
                ) : (
                  <form
                    onSubmit={(ev) => {
                      ev.preventDefault();
                      if (!feedbackText.trim()) return;
                      setFeedbackSent(true);
                      setFeedbackText('');
                    }}
                    className="space-y-3"
                  >
                    <textarea
                      rows={3}
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      placeholder="Comment on scheduling, documentation turnaround, or callback coordination..."
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg"
                    >
                      Submit Service Feedback
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'emergency' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-950">
                  Emergency Assistance History
                </h2>
                <Link
                  href="/emergency"
                  className="text-xs font-semibold text-red-700 hover:underline inline-flex items-center gap-1"
                >
                  <PhoneCall className="w-3.5 h-3.5" /> New Urgent Request
                </Link>
              </div>

              {emergencies.length === 0 ? (
                <p className="p-5 rounded-xl bg-white border border-slate-200 text-sm text-slate-600">
                  No emergency legal requests found.
                </p>
              ) : (
                emergencies.map((emg) => (
                  <button
                    key={emg.id}
                    type="button"
                    onClick={() => setSelectedEmergencyId(emg.id)}
                    className={`w-full text-left p-4 rounded-xl border space-y-1.5 transition-colors ${
                      selectedEmergencyId === emg.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs opacity-80">
                      <span className="font-mono tabular-nums">{emg.caseRef}</span>
                      <span>{emg.createdLabel}</span>
                    </div>
                    <p className="text-sm font-bold">{emg.issueType}</p>
                    <p className="text-xs opacity-85">
                      {emg.city}, {emg.state} · Status: {emg.status}
                    </p>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-7">
              {selectedEmergencyId ? (
                <div className="p-6 rounded-xl bg-white border border-slate-200 space-y-4">
                  <h3 className="text-base font-bold text-slate-950 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-slate-700" />
                    Secure Case Messages ({selectedEmergencyId})
                  </h3>
                  <div className="border border-slate-200 rounded-lg bg-slate-50 h-64 p-4 space-y-2.5 overflow-y-auto">
                    {caseMessages.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No messages yet for this case reference. Send an update below.
                      </p>
                    ) : (
                      caseMessages.map((m) => (
                        <div
                          key={m.id}
                          className={`p-3 rounded-lg text-xs max-w-[85%] ${
                            m.senderRole === 'client'
                              ? 'bg-slate-900 text-white ml-auto'
                              : 'bg-white border border-slate-200 text-slate-800'
                          }`}
                        >
                          <p className="font-semibold mb-1">{m.senderName}</p>
                          <p>{m.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleSendCaseMessage} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={caseMsgText}
                      onChange={(e) => setCaseMsgText(e.target.value)}
                      placeholder="Send secure message to Operations / Assigned Advocate..."
                      className="flex-1 px-3.5 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    <button
                      type="submit"
                      disabled={!caseMsgText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </form>
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-white border border-slate-200 text-sm text-slate-600">
                  Select an emergency case to view secure messages and assigned advocate details.
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'consultations' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-950">
                My Appointments & Payment Receipts
              </h2>
              <Link
                href="/consult"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 underline"
              >
                <Calendar className="w-3.5 h-3.5" /> Book New Consultation
              </Link>
            </div>
            {consultations.length === 0 ? (
              <div className="p-6 rounded-xl bg-white border border-slate-200 text-sm text-slate-600">
                No consultations booked yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {consultations.map((con) => (
                  <div
                    key={con.id}
                    className="p-5 rounded-xl bg-white border border-slate-200 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {con.caseRef}
                      </span>
                      <span className="font-semibold text-slate-900">{con.status}</span>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-950">{con.advocateName}</h3>
                      <p className="text-xs text-slate-600">
                        {con.practiceArea} · {con.legalProblem}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                      <span className="tabular-nums">
                        {con.slotDate}, {con.slotTime} · {con.consultationMode}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-900 tabular-nums">
                        <Receipt className="w-3.5 h-3.5" /> Rs {con.feeAmount}
                      </span>
                    </div>
                    {con.status !== 'COMPLETED' && con.status !== 'CANCELLED' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleRescheduleConsultation(con.id)}
                          className="px-3 py-1.5 border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50"
                        >
                          Reschedule Slot
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelConsultation(con.id)}
                          className="px-3 py-1.5 border border-red-200 text-red-700 text-xs font-semibold rounded-lg hover:bg-red-50"
                        >
                          Cancel Booking
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-950">
                Document Drafting & Uploaded Records
              </h2>
              <Link
                href="/documentation"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 underline"
              >
                <FileText className="w-3.5 h-3.5" /> New Drafting Request
              </Link>
            </div>

            {documents.length === 0 ? (
              <div className="p-6 rounded-xl bg-white border border-slate-200 text-sm text-slate-600">
                No document drafting requests submitted yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {documents.map((d) => (
                  <div
                    key={d.id}
                    className="p-5 rounded-xl bg-white border border-slate-200 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {d.caseRef}
                      </span>
                      <span className="font-semibold text-slate-800">{d.status}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950">{d.title}</h3>
                    <p className="text-xs text-slate-600">
                      Category: {d.documentType}
                      {d.assignedAdvocateName ? ` · Reviewer: ${d.assignedAdvocateName}` : ''}
                    </p>
                    {d.supportingFileNames.length > 0 && (
                      <p className="text-xs text-slate-500">
                        Attached files: {d.supportingFileNames.join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-950">
                Saved LEGAL SHIELD AI Triage Briefs
              </h2>
              <Link
                href="/ai-assistant"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 underline"
              >
                Ask LEGAL SHIELD AI <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {aiEnquiries.length === 0 ? (
              <div className="p-6 rounded-xl bg-white border border-slate-200 text-sm text-slate-600">
                No saved AI legal triage enquiries yet.
              </div>
            ) : (
              <div className="space-y-3">
                {aiEnquiries.map((aiItem) => (
                  <div
                    key={aiItem.id}
                    className="p-5 rounded-xl bg-white border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {aiItem.caseEnquiryId}
                      </span>
                      <span>
                        {aiItem.legalCategory} · {aiItem.urgency}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-950">{aiItem.userQuery}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{aiItem.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </PrePortalSessionGate>
    </div>
  );
}
