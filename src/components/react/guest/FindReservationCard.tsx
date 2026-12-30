import { useState, type FormEvent } from 'react';
import { PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import { IconCalendar } from './icons';

interface PublicReservation {
  id: string;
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

function StayDetails({
  stay,
  onBack,
  backLabel,
}: {
  stay: PublicReservation;
  onBack: () => void;
  backLabel: string;
}) {
  return (
    <div className="gp-lookup-result" role="status">
      <p className="gp-lookup-hello">Hello, {stay.firstName}</p>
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
      <button type="button" className="gp-btn gp-btn-ghost" onClick={onBack}>
        {backLabel}
      </button>
    </div>
  );
}

export function FindReservationCard() {
  const [lastName, setLastName] = useState('');
  const [arrivalDate, setArrivalDate] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stays, setStays] = useState<PublicReservation[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  function resetLookup() {
    setStays(null);
    setSelectedId(null);
    setError('');
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setStays(null);
    setSelectedId(null);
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
        reservations?: PublicReservation[];
      };
      if (response.status === 429) {
        setError(data.error || 'Please wait a few minutes before trying again.');
        return;
      }
      const reservations = Array.isArray(data.reservations) ? data.reservations : [];
      if (!response.ok || reservations.length === 0) {
        setError(
          data.error === 'not found' || response.status === 404
            ? 'We could not find a reservation with those details. Check the last name and email or phone, or call the office.'
            : data.error || 'We could not look that up right now. Please call the office.',
        );
        return;
      }
      setStays(reservations);
      if (reservations.length === 1) setSelectedId(reservations[0].id);
    } catch {
      setError('We could not look that up right now. Please call the office.');
    } finally {
      setBusy(false);
    }
  }

  const selected = stays?.find((stay) => stay.id === selectedId) ?? null;
  const showList = Boolean(stays && stays.length > 1 && !selected);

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
        Enter the last name, plus the email or phone on the reservation. Arrival date is optional.
        We only show the first name, site, dates, and status. We never show email, phone, or anyone else’s stay.
      </p>

      {selected ? (
        <StayDetails
          stay={selected}
          onBack={stays && stays.length > 1 ? () => setSelectedId(null) : resetLookup}
          backLabel={stays && stays.length > 1 ? 'Back to your stays' : 'Look up another stay'}
        />
      ) : showList && stays ? (
        <div className="gp-lookup-list" role="status">
          <p className="gp-lookup-hello">Hello, {stays[0].firstName}</p>
          <p className="gp-lookup-pick">You have more than one stay. Tap the one you want to see.</p>
          <ul>
            {stays.map((stay) => (
              <li key={stay.id}>
                <button
                  type="button"
                  className="gp-lookup-stay"
                  onClick={() => setSelectedId(stay.id)}
                >
                  <span className="gp-lookup-stay-site">Site {stay.site || 'Assigned at check-in'}</span>
                  <span className="gp-lookup-stay-dates">
                    {formatStayDate(stay.arrivalDate)} – {formatStayDate(stay.departureDate)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="gp-btn gp-btn-ghost" onClick={resetLookup}>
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
            <span>Arrival date (optional)</span>
            <input
              name="arrivalDate"
              type="date"
              value={arrivalDate}
              onChange={(e) => setArrivalDate(e.target.value)}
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
