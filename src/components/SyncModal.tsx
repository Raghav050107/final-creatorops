import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { X, Check, Copy, Share2, RefreshCw } from 'lucide-react';

interface SyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Signs another device into this account. The server issues a one-time code
 * that works for 10 minutes; the phone types it on the sign-in page or opens
 * the link. Both devices then read and write the same data on the server.
 */
export const SyncModal: React.FC<SyncModalProps> = ({ isOpen, onClose }) => {
  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);

  const makeCode = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.createPairingCode();
      setCode(res.code);
      setExpiresAt(Date.parse(res.expiresAt));
    } catch (err: any) {
      setError(err?.message || 'Could not make a code. Try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    makeCode();
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, makeCode]);

  if (!isOpen) return null;

  const secondsLeft = Math.max(0, Math.round((expiresAt - now) / 1000));
  const expired = Boolean(code) && secondsLeft === 0;
  const link = code ? `${window.location.origin}/#pair=${code}` : '';

  const copy = (what: 'link' | 'code') => {
    navigator.clipboard.writeText(what === 'link' ? link : code);
    setCopied(what);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Sign in to CreatorOps', url: link });
        return;
      } catch {
        // Share sheet dismissed; fall back to copying.
      }
    }
    copy('link');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-accent-deep/40 p-4 backdrop-blur-[2px]"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="link-phone-title" className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 pb-4 pt-5">
          <div>
            <h3 id="link-phone-title" className="display text-[22px] leading-tight text-ink">Link a phone</h3>
            <p className="mt-1 text-[13px] text-ink-muted">Signs the phone into your account. Both devices see the same data.</p>
          </div>
          <button onClick={onClose} className="icon-btn" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {error ? (
            <p role="alert" className="rounded-md border border-warn-border bg-warn-bg px-3 py-2.5 text-[13px] text-warn">{error}</p>
          ) : (
            <div className="rounded-xl border border-border bg-bg px-4 py-5 text-center">
              <p className="text-[13px] text-ink-muted">On the phone, choose “Sign in with a code” and enter</p>
              <p className={`figure mt-2 text-[40px] leading-none tracking-[0.12em] ${expired ? 'text-ink-light line-through' : 'text-ink'}`} aria-live="polite">
                {loading && !code ? '····-····' : code}
              </p>
              <p className="mt-3 text-[12.5px] text-ink-muted">
                {expired ? 'This code has expired.' : code ? `Works once, for ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')} more.` : ' '}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {(expired || error) ? (
              <button type="button" onClick={makeCode} disabled={loading} className="btn-primary h-9 flex-1">
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                New code
              </button>
            ) : (
              <>
                <button type="button" onClick={share} disabled={!code} className="btn-primary h-9 flex-1">
                  <Share2 className="h-4 w-4" strokeWidth={1.75} />
                  Send sign-in link
                </button>
                <button type="button" onClick={() => copy('code')} disabled={!code} className="btn-secondary h-9">
                  {copied === 'code' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied === 'code' ? 'Copied' : 'Copy code'}
                </button>
              </>
            )}
          </div>
          <p className="text-[12.5px] leading-relaxed text-ink-muted">
            The link signs in whoever opens it, so send it only to yourself. To sign out every device later, change your password.
          </p>
        </div>
      </div>
    </div>
  );
};
