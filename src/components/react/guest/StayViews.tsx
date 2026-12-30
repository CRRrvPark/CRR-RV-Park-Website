import type { GuestStayCard, StaffStayExtras } from '@lib/guest-staff';

export function formatStayDate(iso: string): string {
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

export function StaffStayLines({ extras }: { extras: StaffStayExtras }) {
  return (
    <span className="gp-lookup-stay-staff">
      <span>Name {extras.fullName}</span>
      <span>Phone {extras.phone}</span>
      <span>Email {extras.email}</span>
      <span>Lookup code {extras.lookupCode}</span>
      <span>Status {extras.status}</span>
    </span>
  );
}

export function StayListButton({
  stay,
  extras,
  onClick,
}: {
  stay: GuestStayCard;
  extras?: StaffStayExtras;
  onClick: () => void;
}) {
  return (
    <button type="button" className="gp-lookup-stay" onClick={onClick}>
      <span className="gp-lookup-stay-site">Site {stay.site || 'Assigned at check-in'}</span>
      <span className="gp-lookup-stay-dates">
        {formatStayDate(stay.arrivalDate)} – {formatStayDate(stay.departureDate)}
      </span>
      {extras ? <StaffStayLines extras={extras} /> : null}
    </button>
  );
}

export function StayDetails({
  stay,
  extras,
  onBack,
  backLabel,
}: {
  stay: GuestStayCard;
  extras?: StaffStayExtras;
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
        {extras ? (
          <>
            <div>
              <dt>Name</dt>
              <dd>{extras.fullName}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{extras.phone}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{extras.email}</dd>
            </div>
            <div>
              <dt>Lookup code</dt>
              <dd>{extras.lookupCode}</dd>
            </div>
          </>
        ) : null}
      </dl>
      <button type="button" className="gp-btn gp-btn-ghost" onClick={onBack}>
        {backLabel}
      </button>
    </div>
  );
}
