import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  KeyRound,
  Languages,
  Lock,
  LogOut,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { FATUGA_LOGO_URL, LANGUAGE_COPY } from '../data/seedData';
import { LanguageCode } from '../types/erp';

export function LoginPage() {
  const {
    language,
    setLanguage,
    firebaseUser,
    signInAdminWithGoogle,
    signInWithSixDigit,
    signOutFirebase,
    authError,
    clearAuthError,
    classes,
    students,
  } = useErp();

  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [googleBusy, setGoogleBusy] = useState<boolean>(false);
  const [logoutBusy, setLogoutBusy] = useState<boolean>(false);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);

  const copy = LANGUAGE_COPY[language];

  const handlePortalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setSubmitting(true);
    try {
      await signInWithSixDigit(username.trim(), password);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminGoogle = async () => {
    clearAuthError();
    setGoogleBusy(true);
    try {
      await signInAdminWithGoogle();
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleLogout = async () => {
    setLogoutBusy(true);
    try {
      await signOutFirebase();
    } finally {
      setLogoutBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-body flex flex-col">
      <header className="w-full px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white">
        <div className="flex items-center gap-3">
          <img
            src={FATUGA_LOGO_URL}
            alt="Fatuga School Crest"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded object-cover border border-[#E2E8F0]"
          />
          <div>
            <span className="font-headline text-headline-sm text-[#0F172A] block">Fatuga School</span>
            <span className="font-body text-body-sm text-[#475569]">1. Login · School Management ERP</span>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap" role="group" aria-label="Language switcher">
            <Languages className="w-4 h-4 text-[#475569]" />
            {(['en', 'so', 'am', 'ar'] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                className={`px-2.5 py-1 rounded font-label text-label-md cursor-pointer transition-colors ${
                  language === code
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {LANGUAGE_COPY[code].label}
              </button>
            ))}
          </div>
          {firebaseUser && (
            <button
              type="button"
              disabled={logoutBusy}
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#DC2626]/40 bg-[#FEE2E2]/60 text-[#B91C1C] hover:bg-[#FEE2E2] font-label text-label-md cursor-pointer transition-colors disabled:opacity-60"
            >
              <LogOut className="w-4 h-4" />
              <span>{logoutBusy ? 'Signing out...' : 'Log Out'}</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <section className="lg:col-span-5 bg-[#0F766E] text-white p-8 lg:p-12 flex flex-col justify-between gap-8">
          <div className="flex flex-col gap-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00504A] w-fit">
              <ShieldCheck className="w-4 h-4 text-[#CCFBF1]" />
              <span className="font-label text-label-md">2026/27 · 2019 EC Academic Year</span>
            </div>
            <h1 className="font-headline text-display-md text-balance">{copy.heroTitle}</h1>
            <p className="font-body text-body-lg opacity-90 max-w-prose text-pretty">{copy.heroDesc}</p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-8 border-t border-[#00504A]">
            <div>
              <p className="font-headline text-headline-lg tabular-nums">{students.length > 0 ? students.length : 'Live'}</p>
              <p className="font-body text-body-sm opacity-95">Cloud Records</p>
            </div>
            <div>
              <p className="font-headline text-headline-lg tabular-nums">{classes.length > 0 ? classes.length : 'Sync'}</p>
              <p className="font-body text-body-sm opacity-95">Active Sync</p>
            </div>
            <div>
              <p className="font-headline text-headline-lg tabular-nums">4</p>
              <p className="font-body text-body-sm opacity-95">Role Portals</p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 flex items-center justify-center p-6 lg:p-12">
          <div className="w-full max-w-md bg-white rounded-md border border-[#E2E8F0] p-8 flex flex-col gap-6 shadow-sm">
            <div className="flex items-center gap-3">
              <img
                src={FATUGA_LOGO_URL}
                alt="Fatuga School Logo"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-md object-cover border border-[#E2E8F0]"
              />
              <div>
                <h2 className="font-headline text-headline-lg text-[#0F172A]">{copy.loginTitle}</h2>
                <p className="font-body text-body-sm text-[#475569]">
                  Role-verified sign-in for Fatuga School
                </p>
              </div>
            </div>

            {firebaseUser && (
              <div className="p-3.5 rounded border border-[#C9A227]/50 bg-[#FAF8F4] flex flex-col gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-[#0B3B36]">Currently signed in</p>
                    <p className="font-body text-body-sm text-[#475569] truncate">
                      {firebaseUser.email || 'Active portal session'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={logoutBusy}
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center justify-center gap-2 w-full px-3.5 py-2 rounded border border-[#DC2626]/40 bg-white text-[#B91C1C] hover:bg-[#FEE2E2]/60 font-label text-label-md cursor-pointer transition-colors disabled:opacity-60"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{logoutBusy ? 'Signing out...' : 'Log Out & Switch Account'}</span>
                </button>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="p-3 rounded border border-[#DC2626]/30 bg-[#FEE2E2] text-[#7F1D1D] text-body-sm flex items-start gap-2.5 break-words select-text"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="min-w-0 break-words">{authError}</span>
              </div>
            )}

            {/* Teacher, Finance, Student / Parent 6-Digit Login */}
            <form className="flex flex-col gap-4" onSubmit={(e) => void handlePortalSubmit(e)}>
              <div className="flex items-center gap-2 text-[#0B3B36]">
                <KeyRound className="w-4 h-4 text-[#0F766E]" />
                <span className="font-label text-label-md">
                  Teacher, Finance &amp; Student / Parent Login
                </span>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-[#0F172A]">6-Digit Username</span>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-[#475569] absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit ID"
                    className="w-full pl-9 pr-3 py-2.5 rounded border border-[#CBD5E1] bg-white text-[#0F172A] font-mono text-body-md tracking-wider focus:outline-none focus:border-[#0F766E] focus:ring-1 focus:ring-[#0F766E]"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-[#0F172A]">Password</span>
                  <button
                    type="button"
                    onClick={() => setHelpOpen((o) => !o)}
                    className="font-label text-label-sm text-[#0F766E] hover:underline cursor-pointer"
                  >
                    Need help?
                  </button>
                </div>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-[#475569] absolute left-3 pointer-events-none" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-9 pr-3 py-2.5 rounded border border-[#CBD5E1] bg-white text-[#0F172A] font-body text-body-md focus:outline-none focus:border-[#0F766E] focus:ring-1 focus:ring-[#0F766E]"
                  />
                </div>
              </label>

              {helpOpen && (
                <div className="p-3 rounded bg-[#F1F5F9] border border-[#E2E8F0] text-body-sm text-[#475569]">
                  Accounts are created and managed by the School Admin under <strong>Accounts &amp; Logins</strong>. If you lost your password, ask the Admin to reset your password or issue a new login card.
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded bg-[#0F766E] text-white hover:bg-[#00504A] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <span className="font-label text-label-lg">
                  {submitting ? 'Verifying Account...' : 'Sign In'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Divider */}
            <div className="relative flex items-center gap-3">
              <div className="flex-1 h-px bg-[#E2E8F0]" />
              <span className="font-label text-label-sm text-[#64748B] uppercase tracking-wider">
                School Admin Only
              </span>
              <div className="flex-1 h-px bg-[#E2E8F0]" />
            </div>

            {/* Admin Google Sign-In */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={googleBusy}
                onClick={() => void handleAdminGoogle()}
                className="inline-flex items-center justify-center gap-2.5 w-full px-4 py-2.5 rounded border border-[#0B3B36] bg-[#0B3B36] hover:bg-[#134E48] text-white font-label text-label-md disabled:opacity-60 cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-[#E6C96A]" />
                <span>
                  {googleBusy ? 'Connecting Google...' : 'Continue with Google (Admin)'}
                </span>
              </button>
              <p className="text-[12px] text-[#64748B] text-center leading-relaxed">
                First-time setup saves the first Google account as the sole Admin and locks setup forever. All other Google accounts are rejected.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
