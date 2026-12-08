import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Smartphone, ArrowRight } from 'lucide-react';

// Demo shortcuts only in local development: in production the demo accounts
// have a different password, and the sign-in page shouldn't list accounts.
const SHOW_DEMO = import.meta.env.MODE === 'development';

/** Reads a pairing code from a link like https://site/#pair=ABCD-EFGH and clears it from the address bar. */
function takePairCodeFromUrl(): string {
  const code = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('pair') || '';
  if (code) window.history.replaceState({}, document.title, window.location.pathname);
  return code;
}

const DEMO_ACCOUNTS = [
  { key: 'jordan' as const, role: 'Agency owner', email: 'admin@unseenhours.com' },
  { key: 'sam' as const, role: 'Operations manager', email: 'sam@unseenhours.com' },
];

export const AuthPage: React.FC = () => {
  const { login, loginWithCode, register, switchDemoUser } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'code'>('login');
  const [code, setCode] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Opening a "link this phone" link signs straight in.
  useEffect(() => {
    const fromUrl = takePairCodeFromUrl();
    if (!fromUrl) return;
    setMode('code');
    setCode(fromUrl);
    setLoading(true);
    loginWithCode(fromUrl)
      .catch((err) => setError(err?.message || 'That code did not work. Make a new one on the signed-in device.'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginWithCode(code);
    } catch (err: any) {
      setError(err?.message || 'That code did not work. Make a new one on the signed-in device.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        if (!agencyName.trim()) throw new Error('Enter your agency name.');
        if (!name.trim()) throw new Error('Enter your name.');
        await register(agencyName, name, email, password);
      }
    } catch (err: any) {
      setError(err?.message || 'That email and password did not match. Check both and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = async (userType: 'jordan' | 'sam') => {
    setError('');
    setLoading(true);
    try {
      await switchDemoUser(userType);
    } catch (err: any) {
      setError(err?.message || 'The demo account could not be opened. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Brand panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-accent-deep p-12 text-indigo-100 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-indigo-100 text-[13px] font-semibold text-accent-deep">
            UH
          </div>
          <span className="text-[15px] font-medium text-white">Unseen Hours</span>
        </div>

        <div className="max-w-[26rem]">
          <h1 className="display text-[56px] leading-[1.02] text-white">
            Talent operations for Unseen Hours
          </h1>
          <p className="mt-6 text-[15px] leading-relaxed text-indigo-200/90">
            Brand deals, posting dates and creator payouts in one workspace that stays in sync
            between your laptop and phone.
          </p>
        </div>

        <dl className="grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-6 text-[13px]">
          <div>
            <dt className="text-indigo-300">Pipeline</dt>
            <dd className="mt-1 text-white">Inbound to paid</dd>
          </div>
          <div>
            <dt className="text-indigo-300">Calendar</dt>
            <dd className="mt-1 text-white">Every live date</dd>
          </div>
          <div>
            <dt className="text-indigo-300">Payouts</dt>
            <dd className="mt-1 text-white">Cut and invoices</dd>
          </div>
        </dl>

        {/* Faint monogram arc, the only decoration on the page */}
        <svg
          aria-hidden
          viewBox="0 0 400 400"
          className="pointer-events-none absolute -right-28 top-1/2 h-[520px] w-[520px] -translate-y-1/2 text-white/[0.04]"
        >
          <path d="M110 60v170a90 90 0 0 0 180 0V60" fill="none" stroke="currentColor" strokeWidth="56" strokeLinecap="round" />
        </svg>
      </section>

      {/* Form */}
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[380px]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent-deep text-[13px] font-semibold text-indigo-100">
              UH
            </div>
            <span className="text-[15px] font-medium text-ink">Unseen Hours</span>
          </div>

          <h2 className="display text-[34px] leading-tight text-ink">
            {mode === 'login' ? 'Sign in' : mode === 'code' ? 'Sign in with a code' : 'Create an agency'}
          </h2>
          <p className="mt-2 text-[14px] text-ink-muted">
            {mode === 'code' ? (
              <>
                On a device that's already signed in, open the menu and choose Link a phone.{' '}
                <button type="button" onClick={() => { setMode('login'); setError(''); }} className="font-medium text-accent underline-offset-4 hover:underline">
                  Use email instead
                </button>
              </>
            ) : mode === 'login' ? (
              <>
                New here?{' '}
                <button type="button" onClick={() => { setMode('register'); setError(''); }} className="font-medium text-accent underline-offset-4 hover:underline">
                  Create an agency
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button type="button" onClick={() => { setMode('login'); setError(''); }} className="font-medium text-accent underline-offset-4 hover:underline">
                  Sign in
                </button>
              </>
            )}
          </p>

          {mode === 'code' ? (
            <form onSubmit={handleCodeSubmit} className="mt-8 space-y-4">
              {error && (
                <div role="alert" className="rounded-md border border-warn-border bg-warn-bg px-3 py-2.5 text-[13px] text-warn">
                  {error}
                </div>
              )}
              <Field label="Code">
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  autoComplete="one-time-code"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="ABCD-EFGH"
                  className="field text-center text-[18px] tracking-[0.2em]"
                />
              </Field>
              <button type="submit" disabled={loading || code.replace(/[^A-Za-z0-9]/g, '').length < 8} className="btn-primary h-10 w-full">
                {loading ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            {error && (
              <div role="alert" className="rounded-md border border-warn-border bg-warn-bg px-3 py-2.5 text-[13px] text-warn">
                {error}
              </div>
            )}

            {mode === 'register' && (
              <>
                <Field label="Agency name">
                  <input
                    type="text"
                    required
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                    autoComplete="organization"
                    className="field"
                  />
                </Field>
                <Field label="Your name">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    className="field"
                  />
                </Field>
              </>
            )}

            <Field label="Work email">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@agency.com"
                className="field"
              />
            </Field>

            <Field label="Password">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={mode === 'login' ? undefined : 8}
                className="field"
              />
            </Field>

            <button type="submit" disabled={loading} className="btn-primary h-10 w-full">
              {mode === 'login' ? (loading ? 'Signing in…' : 'Sign in') : loading ? 'Creating agency…' : 'Create agency'}
            </button>
          </form>
          )}

          {mode === 'login' && (
            <button type="button" onClick={() => { setMode('code'); setError(''); }} className="btn-ghost mt-2 h-10 w-full">
              <Smartphone className="h-4 w-4" strokeWidth={1.75} />
              Sign in with a code from another device
            </button>
          )}

          {SHOW_DEMO && mode === 'login' && (
          <div className="mt-10 border-t border-border pt-6">
            <p className="text-[13px] text-ink-muted">Or open the demo workspace as</p>
            <div className="mt-3 divide-y divide-border overflow-hidden rounded-lg border border-border bg-white">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.key}
                  type="button"
                  onClick={() => handleQuickDemoLogin(acct.key)}
                  disabled={loading}
                  className="group flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-slate-50 disabled:opacity-50"
                >
                  <span>
                    <span className="block text-[14px] font-medium text-ink">{acct.role}</span>
                    <span className="block text-[12.5px] text-ink-muted">{acct.email}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-ink-light transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                </button>
              ))}
            </div>
          </div>
          )}
        </div>
      </section>
    </div>
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block">
    <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
    {children}
  </label>
);
