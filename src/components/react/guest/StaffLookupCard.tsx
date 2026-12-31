import { useState, type FormEvent } from 'react';
import { PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import {
  STAFF_PAGE_SIZE,
  STAFF_SEARCH_PATH,
  staffSearchBody,
  staffStayExtras,
  staffStayToGuestCard,
  type StaffStay,
} from '@lib/guest-staff';
import { IconCalendar } from './icons';
import { StayDetails, StayListButton } from './StayViews';

interface SearchResponse {
  ok?: boolean;
  error?: string;
  page?: number;
  pageSize?: number;
  total?: number;
  rows?: StaffStay[];
}

export function StaffLookupCard({ token }: { token: string }) {
  const [q, setQ] = useState('');
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<StaffStay[] | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  function resetLookup() {
    setRows(null);
    setSelectedCode(null);
    setError('');
    setPage(1);
    setTotal(0);
  }

  async function search(nextPage: number, append: boolean) {
    if (busy) return;
    setBusy(true);
    setError('');
    if (!append) {
      setRows(null);
      setSelectedCode(null);
    }
    try {
      const response = await fetch(STAFF_SEARCH_PATH, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(staffSearchBody(q, date, nextPage)),
      });
      const data = (await response.json().catch(() => ({}))) as SearchResponse;
      if (response.status === 401 || response.status === 403) {
        setError('Staff search needs a staff sign-in.');
        return;
      }
      if (!response.ok) {
        setError(data.error || 'We could not look that up right now. Please call the office.');
        return;
      }
      const nextRows = Array.isArray(data.rows) ? data.rows : [];
      setPage(data.page ?? nextPage);
      setTotal(data.total ?? nextRows.length);
      setRows((current) => (append && current ? [...current, ...nextRows] : nextRows));
      if (!append && nextRows.length === 1) setSelectedCode(nextRows[0].lookupCode);
    } catch {
      setError('We could not look that up right now. Please call the office.');
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await search(1, false);
  }

  const selected = rows?.find((stay) => stay.lookupCode === selectedCode) ?? null;
  const showList = Boolean(rows && rows.length > 0 && !selected);
  const canShowMore = Boolean(rows && rows.length < total);

  return (
    <section className="gp-card" id="find-reservation">
      <div className="gp-card-head">
        <span className="gp-card-icon">
          <IconCalendar />
        </span>
        <div>
          <h2>Find a reservation</h2>
          <p>
            Look up any stay so you can walk a guest through the same cards they see.
            This does not change a booking.
          </p>
        </div>
      </div>

      <p className="gp-note">
        Search by name, email, phone, site, or Firefly lookup code. Arrival date is optional.
        Last name is not required.
      </p>

      {selected ? (
        <StayDetails
          stay={staffStayToGuestCard(selected)}
          extras={staffStayExtras(selected)}
          onBack={rows && rows.length > 1 ? () => setSelectedCode(null) : resetLookup}
          backLabel={rows && rows.length > 1 ? 'Back to matching stays' : 'Look up another stay'}
        />
      ) : showList && rows ? (
        <div className="gp-lookup-list" role="status">
          <p className="gp-lookup-pick">
            {total === 1
              ? 'One stay matched. Tap it to see the guest view.'
              : `${total} stays matched. Tap the one you want to see.`}
          </p>
          <ul>
            {rows.map((stay) => (
              <li key={stay.lookupCode}>
                <StayListButton
                  stay={staffStayToGuestCard(stay)}
                  extras={staffStayExtras(stay)}
                  onClick={() => setSelectedCode(stay.lookupCode)}
                />
              </li>
            ))}
          </ul>
          {canShowMore && (
            <button
              type="button"
              className="gp-btn gp-btn-ghost"
              disabled={busy}
              onClick={() => void search(page + 1, true)}
            >
              {busy ? 'Loading…' : `Show more (${STAFF_PAGE_SIZE} per page)`}
            </button>
          )}
          <button type="button" className="gp-btn gp-btn-ghost" onClick={resetLookup}>
            Look up another stay
          </button>
        </div>
      ) : (
        <form className="gp-form gp-lookup-form" onSubmit={onSubmit}>
          <label className="gp-field">
            <span>Name, email, phone, site, or lookup code</span>
            <input
              name="q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={120}
              autoComplete="off"
            />
          </label>
          <label className="gp-field">
            <span>Arrival date (optional)</span>
            <input
              name="arrivalDate"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          {error && <p className="gp-error">{error}</p>}
          {rows && rows.length === 0 && !error && (
            <p className="gp-error">No stays matched that search.</p>
          )}
          <button className="gp-btn gp-btn-primary" type="submit" disabled={busy}>
            {busy ? 'Looking up…' : 'Find a reservation'}
          </button>
          <p className="gp-fine">
            Need help? Call <a href={PHONE_TEL}>{PHONE_DISPLAY}</a>
          </p>
        </form>
      )}
    </section>
  );
}
