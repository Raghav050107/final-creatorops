/** The token from an emailed reset link (#reset=…), left in the address bar until used. */
export function readResetToken(): string {
  return new URLSearchParams(window.location.hash.replace(/^#/, '')).get('reset') || '';
}

