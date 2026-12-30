import { useState, type FormEvent } from 'react';
import { PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import { IconCalendar } from './icons';

interface PublicReservation {
  firstName: string;
  site: string;
  arrivalDate: string;
  departureDate: string;
  status: string;
}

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

export function FindReservationCard() {
  const [lastName, setLastName] = useState('');
  const [arrivalDate, setArrivalDate] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PublicReservation | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const response = await fetch('/api/guest/reservation-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lastName,
          arrivalDate,
          email,
          phone,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        reservation?: PublicReservation;
      };
      if (response.status === 429) {
        setError(data.error || 'Please wait a few minutes before trying again.');
        return;
      }
      if (!response.ok || !data.reservation) {
        setError(
          data.error === 'not found' || response.status === 404
            ? 'We could not find a reservation with those details. Check the last name, arrival date, and email or phone, or call the office.'
            : data.error || 'We could not look that up right now. Please call the office.',
        );
        return;
      }
      setResult(data.reservation);
    } catch {
      setError('We could not look that up right now. Please call the office.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="gp-card" id="find-reservation">
      <div className="gp-card-head">
        <span className="gp-card-icon">
          <IconCalendar />
        </span>
        <div>
          <h2>Find my reservation</h2>
          <p>
            Look up your stay so you can confirm the site and dates. This does not change a booking.
          </p>
        </div>
      </div>

      <p className="gp-note">
        Enter the last name and arrival date, plus the email or phone on the reservation.
        We only show the first name, site, dates, and status. We never show email, phone, or anyone else’s stay.
      </p>

      {result ? (
        <div className="gp-lookup-result" role="status">
          <p className="gp-lookup-hello">Hello, {result.firstName}</p>
          <dl>
            <div>
              <dt>Site</dt>
              <dd>{result.site || 'Assigned at check-in'}</dd>
            </div>
            <div>
              <dt>Arrival</dt>
              <dd>{formatStayDate(result.arrivalDate)}</dd>
            </div>
            <div>
              <dt>Departure</dt>
              <dd>{formatStayDate(result.departureDate)}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{result.status}</dd>
            </div>
          </dl>
          <button
            type="button"
            className="gp-btn gp-btn-ghost"
            onClick={() => {
              setResult(null);
              setError('');
            }}
          >
            Look up another stay
          </button>
        </div>
      ) : (
        <form className="gp-form gp-lookup-form" onSubmit={onSubmit}>
          <label className="gp-field">
            <span>Last name</span>
            <input
              name="lastName"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              required
              maxLength={80}
            />
          </label>
          <label className="gp-field">
            <span>Arrival date</span>
            <input
              name="arrivalDate"
              type="date"
              value={arrivalDate}
              onChange={(e) => setArrivalDate(e.target.value)}
              required
            />
          </label>
          <label className="gp-field">
            <span>
              Email <em>(or phone)</em>
            </span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={160}
            />
          </label>
          <label className="gp-field">
            <span>
              Phone <em>(or email)</em>
            </span>
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={40}
            />
          </label>
          {error && <p className="gp-error">{error}</p>}
          <button className="gp-btn gp-btn-primary" type="submit" disabled={busy}>
            {busy ? 'Looking up…' : 'Find my reservation'}
          </button>
          <p className="gp-fine">
            Need help? Call <a href={PHONE_TEL}>{PHONE_DISPLAY}</a>
          </p>
        </form>
      )}
    </section>
  );
}
