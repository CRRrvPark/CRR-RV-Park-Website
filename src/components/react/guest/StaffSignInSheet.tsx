import { useState, type FormEvent } from 'react';
import { browserClient } from '@lib/supabase';
import { STAFF_SESSION_PATH } from '@lib/guest-staff';
import { armStaffSession } from '@lib/guest-staff-client';

export function StaffSignInSheet({
  open,
  onClose,
  onSignedIn,
}: {
  open: boolean;
  onClose: () => void;
  onSignedIn: (token: string) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const sb = browserClient();
      const { data, error: signInError } = await sb.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      const token = data.session?.access_token;
      if (signInError || !token) {
        setError('That email or password did not work.');
        return;
      }
      const response = await fetch(STAFF_SESSION_PATH, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        await sb.auth.signOut();
        setError('This account cannot use staff mode.');
        return;
      }
      setPassword('');
      armStaffSession();
      onSignedIn(token);
    } catch {
      setError('Staff sign-in is not available right now.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gp-sheet-backdrop" role="presentation" onClick={onClose}>
      <div
        className="gp-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="staff-sign-in-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="staff-sign-in-title">Staff sign in</h2>
        <p>Use the same email and password as the staff console. Guests can look up a stay with last name plus email or phone.</p>
        <form className="gp-form gp-lookup-form" onSubmit={onSubmit}>
          <label className="gp-field">
            <span>Email</span>
            <input
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={160}
            />
          </label>
          <label className="gp-field">
            <span>Password</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              maxLength={200}
            />
          </label>
          {error && <p className="gp-error">{error}</p>}
          <button className="gp-btn gp-btn-primary" type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <button type="button" className="gp-btn gp-btn-ghost" onClick={onClose}>
            Cancel
          </button>
        </form>
      </div>
    </div>
  );
}
