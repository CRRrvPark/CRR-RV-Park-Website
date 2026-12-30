import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  FIREFLY_GUEST_PORTAL_URL,
  FIREFLY_RESERVE_URL,
  PHONE_DISPLAY,
  PHONE_TEL,
} from '@lib/park-facts';
import { GUEST_CODE_SENT_MESSAGE } from '@lib/guest-auth-public';
import { guestBrowserClient } from '@lib/guest-supabase';
import { signOutStaffSession } from '@lib/guest-staff-client';
import {
  IconCalendar,
  IconChevron,
  IconExternal,
  IconKey,
  IconPolicy,
} from './icons';

interface PublicReservation {
  id: string;
  firstName: string;
  site: string;
  arrivalDate: string;
  departureDate: string;
  status: string;
}

type Step = 'email' | 'code' | 'signed-in';

function formatStayDate(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function StayCard({ stay }: { stay: PublicReservation }) {
  return (
    <article className="gp-stay-card">
      <p className="gp-stay-hello">Hello, {stay.firstName}</p>
      <dl>
        <div>
          <dt>Site</dt>
          <dd>{stay.site || 'Assigned at check-in'}</dd>
        </div>
        <div>
          <dt>Arrival</dt>
          <dd>{formatStayDate(stay.arrivalDate)}</dd>
        </div>
        <div>
          <dt>Departure</dt>
          <dd>{formatStayDate(stay.departureDate)}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{stay.status}</dd>
        </div>
      </dl>
    </article>
  );
}

export function GuestStaysCard() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [stays, setStays] = useState<PublicReservation[] | null>(null);
  const [ready, setReady] = useState(false);

  const loadStays = useCallback(async () => {
    const sb = guestBrowserClient();
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      setStays(null);
      setStep('email');
      return;
    }
    const response = await fetch('/api/guest/stays', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.status === 401) {
      await signOutStaffSession();
      setStays(null);
      setStep('email');
      return;
    }
    const payload = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      reservations?: PublicReservation[];
    };
    if (!response.ok || !payload.ok) {
      setError('We could not load your stays right now. Please call the office.');
      setStays([]);
      setStep('signed-in');
      return;
    }
    setStays(Array.isArray(payload.reservations) ? payload.reservations : []);
    setStep('signed-in');
    setError('');
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    (async () => {
      try {
        const sb = guestBrowserClient();
        const { data } = await sb.auth.getSession();
        if (!cancelled && data.session) {
          await loadStays();
        }
        const listener = sb.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
            setTimeout(() => {
              void loadStays();
            }, 0);
          }
          if (event === 'SIGNED_OUT') {
            setStays(null);
            setStep('email');
            setCode('');
          }
        });
        unsubscribe = () => listener.data.subscription.unsubscribe();
      } catch {
        if (!cancelled) setError('Sign-in is not available right now. Please call the office.');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [loadStays]);

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/guest/auth/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (response.status === 429) {
        setError(payload.error || 'Please wait a few minutes before requesting another code.');
        return;
      }
      if (!response.ok) {
        setError(payload.error || 'Please enter a valid email address.');
        return;
      }
      setNotice(payload.message || GUEST_CODE_SENT_MESSAGE);
      setStep('code');
    } catch {
      setError('We could not send a code right now. Please call the office.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const token = code.replace(/\s+/g, '');
      const { error: verifyError } = await guestBrowserClient().auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token,
        type: 'email',
      });
      if (verifyError) {
        setError('That code did not work. Check the 6 digits, or request a new code.');
        return;
      }
      await loadStays();
    } catch {
      setError('We could not sign you in right now. Please call the office.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await signOutStaffSession();
    } finally {
      setStays(null);
      setStep('email');
      setCode('');
      setNotice('');
      setError('');
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <section className="gp-card" id="my-stays">
        <div className="gp-card-head">
          <span className="gp-card-icon">
            <IconKey />
          </span>
          <div>
            <h2>My stays</h2>
            <p>Checking whether you are already signed in…</p>
          </div>
        </div>
      </section>
    );
  }

  if (step === 'signed-in') {
    const hasStays = Boolean(stays && stays.length > 0);
    return (
      <section className="gp-card" id="my-stays">
        <div className="gp-card-head">
          <span className="gp-card-icon">
            <IconCalendar />
          </span>
          <div>
            <h2>My stays</h2>
            <p>Your current and upcoming visits, matched to the email you signed in with.</p>
          </div>
        </div>

        {hasStays && stays ? (
          <div className="gp-stay-list">
            {stays.map((stay) => (
              <StayCard key={stay.id} stay={stay} />
            ))}
          </div>
        ) : (
          <div className="gp-stays-empty" role="status">
            <p>
              We do not see a current or upcoming stay for this email. You can look up a reservation
              with Find my reservation below, or book a new stay.
            </p>
          </div>
        )}

        <a className="gp-btn gp-btn-primary" href={FIREFLY_GUEST_PORTAL_URL} target="_blank" rel="noopener noreferrer">
          Pay or change a stay in Firefly
          <IconExternal size={16} />
        </a>
        <a className="gp-btn gp-btn-ghost" href={FIREFLY_GUEST_PORTAL_URL} target="_blank" rel="noopener noreferrer">
          Sign park policies
          <IconExternal size={16} />
        </a>
        <a className="gp-row-link" href="/park-policies" target="_blank" rel="noopener noreferrer">
          <IconPolicy />
          Park rules
          <IconChevron />
        </a>
        {!hasStays && (
          <a className="gp-btn gp-btn-ghost" href={FIREFLY_RESERVE_URL} target="_blank" rel="noopener noreferrer">
            Book a reservation
            <IconExternal size={16} />
          </a>
        )}
        {error && <p className="gp-error">{error}</p>}
        <button type="button" className="gp-btn gp-btn-ghost" onClick={() => void signOut()} disabled={busy}>
          Sign out
        </button>
        <p className="gp-fine">
          Need help? Call <a href={PHONE_TEL}>{PHONE_DISPLAY}</a>
        </p>
      </section>
    );
  }

  return (
    <section className="gp-card" id="my-stays">
      <div className="gp-card-head">
        <span className="gp-card-icon">
          <IconKey />
        </span>
        <div>
          <h2>My stays</h2>
          <p>Sign in with your email to see your current and upcoming visits. No password needed.</p>
        </div>
      </div>

      {step === 'email' ? (
        <form className="gp-form gp-lookup-form" onSubmit={requestCode}>
          <label className="gp-field">
            <span>Email</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={160}
            />
          </label>
          {error && <p className="gp-error">{error}</p>}
          <button className="gp-btn gp-btn-primary" type="submit" disabled={busy}>
            {busy ? 'Sending code…' : 'Email me a sign-in code'}
          </button>
          <p className="gp-fine">
            We send the same message for every email. Need help? Call{' '}
            <a href={PHONE_TEL}>{PHONE_DISPLAY}</a>
          </p>
        </form>
      ) : (
        <form className="gp-form gp-lookup-form" onSubmit={verifyCode}>
          {notice && <p className="gp-note">{notice}</p>}
          <p className="gp-note">
            Enter the 6-digit code from your email. You can also tap the sign-in link in that same
            message.
          </p>
          <label className="gp-field">
            <span>6-digit code</span>
            <input
              name="code"
              className="gp-code-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
              required
              maxLength={6}
              minLength={6}
            />
          </label>
          {error && <p className="gp-error">{error}</p>}
          <button className="gp-btn gp-btn-primary" type="submit" disabled={busy || code.length !== 6}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <button
            type="button"
            className="gp-btn gp-btn-ghost"
            onClick={() => {
              setStep('email');
              setCode('');
              setError('');
            }}
          >
            Use a different email
          </button>
        </form>
      )}
    </section>
  );
}
