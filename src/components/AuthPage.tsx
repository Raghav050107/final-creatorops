import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/useAuth';
import { Smartphone, ArrowRight } from 'lucide-react';
import { ProductMark } from './Sidebar';
import { api } from '../lib/api';

// Demo shortcuts only in local development: in production the demo accounts
// have a different password, and the sign-in page shouldn't list accounts.
const SHOW_DEMO = import.meta.env.MODE === 'development';

/** Reads a pairing code from a link like https://site/#pair=ABCD-EFGH and clears it from the address bar. */
function takePairCodeFromUrl(): string {
  const code = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('pair') || '';
  if (code) window.history.replaceState({}, document.title, window.location.pathname);
  return code;
}

const clearHash = () => window.history.replaceState({}, document.title, window.location.pathname);

const DEMO_ACCOUNTS = [
  { key: 'jordan' as const, role: 'Agency owner', email: 'admin@unseenhours.com' },
  { key: 'sam' as const, role: 'Operations manager', email: 'sam@unseenhours.com' },
];

type Mode = 'login' | 'register' | 'code' | 'forgot' | 'reset';

export const AuthPage: React.FC<{ resetToken?: string; onResetDone?: () => void }> = ({ resetToken = '', onResetDone }) => {
  const { login, loginWithCode, register, resetPassword, switchDemoUser } = useAuth();

  const [mode, setMode] = useState<Mode>(resetToken ? 'reset' : 'login');
  const [sent, setSent] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // An emailed reset link: say straight away if it has expired.
  useEffect(() => {
    if (!resetToken) return;
    setMode('reset');
    setError('');
    setSent('');
    api.checkResetToken(resetToken).catch((err) => setError(err?.message || 'This reset link has expired. Ask for a new one.'));
  }, [resetToken]);

  const go = (next: Mode) => {
    setMode(next);
    setError('');
    setSent('');
    if (mode === 'reset') {
      clearHash();
      onResetDone?.();
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      setSent((await api.requestPasswordReset(email.trim().toLowerCase())).message);
    } catch (err: any) {
      setError(err?.message || 'The reset email could not be sent. Try again in a few minutes.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('The two passwords are different. Type the same password in both boxes.');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(resetToken, password);
      clearHash();
      onResetDone?.();
    } catch (err: any) {
      setError(err?.message || 'This reset link has expired. Ask for a new one.');
      setLoading(false);
    }
  };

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
      {/* Product panel: a worked deal statement is the whole pitch. */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-accent-deep p-12 text-white lg:flex xl:p-16">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.5]"
          style={{
            backgroundImage:
              'radial-gradient(120% 70% at 100% 0%, rgba(92,145,121,0.28) 0%, transparent 60%), radial-gradient(80% 60% at 0% 100%, rgba(192,154,92,0.12) 0%, transparent 70%)',
          }}
        />
        <ProductMark inverted className="relative" />

        <div className="relative max-w-[30rem]">
          <h1 className="display text-[52px] leading-[1.04] tracking-tight text-white xl:text-[60px]">
            Every brand deal, from first email to final payout.
          </h1>
          <p className="mt-6 max-w-[26rem] text-[15px] leading-relaxed text-white/65">
            CreatorOps is the back office for talent agencies: the pipeline, the posting calendar, your
            commission and each creator's payout, kept in one ledger your whole team shares.
          </p>

          <figure className="mt-12 rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-sm">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <p className="text-[13px] text-white/50">Glow &amp; Co. × Aanya Rao</p>
                <p className="mt-0.5 text-[13px] text-white/80">3 Reels and 2 Stories · Paid</p>
              </div>
              <p className="figure text-[30px] leading-none text-white">₹4,80,000</p>
            </div>
            <div className="mt-5 flex h-1.5 overflow-hidden rounded-full bg-white/10">
              <span className="h-full bg-brass-300" style={{ width: '20%' }} />
              <span className="h-full bg-bottle-300" style={{ width: '80%' }} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-[13px]">
              <div>
                <dt className="flex items-center gap-2 text-white/50">
                  <span className="h-2 w-2 rounded-full bg-brass-300" /> Agency, 20%
                </dt>
                <dd className="figure mt-1 text-[20px] text-white">₹96,000</dd>
              </div>
              <div>
                <dt className="flex items-center gap-2 text-white/50">
                  <span className="h-2 w-2 rounded-full bg-bottle-300" /> Creator payout
                </dt>
                <dd className="figure mt-1 text-[20px] text-white">₹3,84,000</dd>
              </div>
            </dl>
            <figcaption className="sr-only">An example deal split into the agency's commission and the creator's payout.</figcaption>
          </figure>
        </div>

        <p className="relative text-[12.5px] text-white/40">Works on laptop and phone. Your data stays in your agency's workspace.</p>
      </section>

      {/* Form */}
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[380px]">
          <div className="mb-12 lg:hidden">
            <ProductMark />
            <p className="mt-4 text-[14px] leading-relaxed text-ink-muted">
              The back office for talent agencies: brand deals, posting calendar, commission and creator payouts in one ledger.
            </p>
          </div>

          <h2 className="display text-[40px] leading-[1.05] tracking-tight text-ink">
            {{ login: 'Sign in', code: 'Sign in with a code', register: 'Create an agency', forgot: 'Reset your password', reset: 'Choose a new password' }[mode]}
          </h2>
          <p className="mt-2 text-[14px] text-ink-muted">
            {mode === 'forgot' ? (
              <>
                Enter the email you sign in with and we'll send you a link to choose a new password.{' '}
                <button type="button" onClick={() => go('login')} className="font-medium text-accent underline-offset-4 hover:underline">
                  Back to sign in
                </button>
              </>
            ) : mode === 'reset' ? (
              <>Pick a password of at least 8 characters. You'll be signed in, and signed out everywhere else.</>
            ) : mode === 'code' ? (
              <>
                On a device that's already signed in, open the menu and choose Link a phone.{' '}
                <button type="button" onClick={() => go('login')} className="font-medium text-accent underline-offset-4 hover:underline">
                  Use email instead
                </button>
              </>
            ) : mode === 'login' ? (
              <>
                New here?{' '}
                <button type="button" onClick={() => go('register')} className="font-medium text-accent underline-offset-4 hover:underline">
                  Create an agency
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button type="button" onClick={() => go('login')} className="font-medium text-accent underline-offset-4 hover:underline">
                  Sign in
                </button>
              </>
            )}
          </p>

          {mode === 'forgot' ? (
            sent ? (
              <div className="mt-8 space-y-4">
                <div role="status" className="rounded-lg border border-border bg-surface px-4 py-3.5 text-[14px] leading-relaxed text-ink">
                  {sent} Check your spam folder if it doesn't arrive in a few minutes.
                </div>
                <button type="button" onClick={() => go('login')} className="btn-primary h-11 w-full text-[14.5px]">
                  Back to sign in
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="mt-8 space-y-4">
                {error && (
                  <div role="alert" className="rounded-lg border border-warn-border bg-warn-bg px-3 py-2.5 text-[13px] text-warn">
                    {error}
                  </div>
                )}
                <Field label="Work email">
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@agency.com" className="field" />
                </Field>
                <button type="submit" disabled={loading} className="btn-primary h-11 w-full text-[14.5px]">
                  {loading ? 'Sending…' : 'Send reset link'}
                </button>
              </form>
            )
          ) : mode === 'reset' ? (
            <form onSubmit={handleResetSubmit} className="mt-8 space-y-4">
              {error && (
                <div role="alert" className="rounded-lg border border-warn-border bg-warn-bg px-3 py-2.5 text-[13px] text-warn">
                  {error}{' '}
                  {/expired|used/i.test(error) && (
                    <button type="button" onClick={() => go('forgot')} className="font-medium underline underline-offset-4">
                      Send a new link
                    </button>
                  )}
                </div>
              )}
              <Field label="New password">
                <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className="field" />
              </Field>
              <Field label="Type it again">
                <input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" className="field" />
              </Field>
              <button type="submit" disabled={loading} className="btn-primary h-11 w-full text-[14.5px]">
                {loading ? 'Saving…' : 'Save password and sign in'}
              </button>
              <button type="button" onClick={() => go('login')} className="btn-ghost h-10 w-full">
                Back to sign in
              </button>
            </form>
          ) : mode === 'code' ? (
            <form onSubmit={handleCodeSubmit} className="mt-8 space-y-4">
              {error && (
                <div role="alert" className="rounded-lg border border-warn-border bg-warn-bg px-3 py-2.5 text-[13px] text-warn">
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
              <button type="submit" disabled={loading || code.replace(/[^A-Za-z0-9]/g, '').length < 8} className="btn-primary h-11 w-full text-[14.5px]">
                {loading ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            {error && (
              <div role="alert" className="rounded-lg border border-warn-border bg-warn-bg px-3 py-2.5 text-[13px] text-warn">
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

            <Field
              label="Password"
              action={
                mode === 'login' ? (
                  <button type="button" onClick={() => go('forgot')} className="text-[13px] font-medium text-accent underline-offset-4 hover:underline">
                    Forgot password?
                  </button>
                ) : undefined
              }
            >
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

            <button type="submit" disabled={loading} className="btn-primary h-11 w-full text-[14.5px]">
              {mode === 'login' ? (loading ? 'Signing in…' : 'Sign in') : loading ? 'Creating agency…' : 'Create agency'}
            </button>
          </form>
          )}

          {mode === 'login' && (
            <button type="button" onClick={() => go('code')} className="btn-ghost mt-2 h-10 w-full">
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

// The action (e.g. "Forgot password?") sits outside the <label>, so clicking it
// doesn't focus the field.
const Field: React.FC<{ label: string; action?: React.ReactNode; children: React.ReactNode }> = ({ label, action, children }) =>
  action ? (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <label htmlFor="auth-password" className="text-[13px] font-medium text-ink">{label}</label>
        {action}
      </div>
      {React.isValidElement(children) ? React.cloneElement(children as React.ReactElement<{ id?: string }>, { id: 'auth-password' }) : children}
    </div>
  ) : (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
      {children}
    </label>
  );
