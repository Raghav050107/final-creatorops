import { APP_URL, IS_PROD, MAIL_FROM, RESEND_API_KEY } from './config';

/** True when emails can be sent (or, in development, printed to the console). */
export const mailEnabled = () => !!(RESEND_API_KEY && APP_URL) || (!IS_PROD && !!APP_URL);

interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export async function sendMail(mail: Mail): Promise<void> {
  if (!RESEND_API_KEY) {
    // Development without a key: show the email in the API log instead.
    console.log(`[mail] To: ${mail.to}\n[mail] Subject: ${mail.subject}\n${mail.text}`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: MAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    // Log the provider's reason for the operator; never send it to the browser.
    console.error(`[mail] Resend refused the email (${res.status}): ${(await res.text()).slice(0, 300)}`);
    throw new Error('mail failed');
  }
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function resetEmail(name: string, link: string, minutes: number): Omit<Mail, 'to'> {
  const first = name.split(' ')[0] || 'there';
  return {
    subject: 'Reset your CreatorOps password',
    text:
      `Hi ${first},\n\nSomeone asked to reset the password for your CreatorOps account. ` +
      `To choose a new password, open this link within ${minutes} minutes:\n\n${link}\n\n` +
      `If you didn't ask for this, ignore this email. Your password stays the same.\n`,
    html: `<!doctype html><html><body style="margin:0;background:#F3F5F5;font-family:Arial,Helvetica,sans-serif;color:#16191B">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #E1E5E6;border-radius:12px">
<tr><td style="padding:28px 28px 8px;font-size:15px;font-weight:bold;color:#1E4A3B">CreatorOps</td></tr>
<tr><td style="padding:8px 28px 0;font-size:15px;line-height:1.55">
<p style="margin:0 0 14px">Hi ${escapeHtml(first)},</p>
<p style="margin:0 0 20px">Someone asked to reset the password for your CreatorOps account. The link works once, for the next ${minutes} minutes.</p>
<p style="margin:0 0 24px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#1E4A3B;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Choose a new password</a></p>
<p style="margin:0 0 28px;font-size:13px;color:#5B6266">If you didn't ask for this, ignore this email. Your password stays the same.</p>
</td></tr></table></td></tr></table></body></html>`,
  };
}
