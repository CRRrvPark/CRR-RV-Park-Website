import {
  APPLE_MAPS_DIRECTIONS_URL,
  CHECK_IN,
  CHECK_OUT,
  FIREFLY_GUEST_PORTAL_URL,
  FIREFLY_RESERVE_URL,
  FULL_ADDRESS,
  GOOGLE_DIRECTIONS_URL,
  GOOGLE_REVIEWS_URL,
  OFFICE_HOURS_BUSY,
  OFFICE_HOURS_OFFSEASON,
  PARK_NAME,
  PHONE_DISPLAY,
  PHONE_TEL,
} from '@lib/park-facts';
import { guestSigninEnabled } from '@lib/guest-auth-public';
import { FindReservationCard } from './FindReservationCard';
import { GuestStaysCard } from './GuestStaysCard';
import { StaffLookupCard } from './StaffLookupCard';
import {
  IconChevron,
  IconClock,
  IconExternal,
  IconKey,
  IconMap,
  IconMessage,
  IconPhone,
  IconPin,
  IconPolicy,
  IconStar,
  IconTrail,
  IconWrench,
} from './icons';

interface Props {
  onTab: (tab: 'home' | 'explore' | 'policies' | 'requests' | 'feedback') => void;
  staffToken?: string | null;
}

export function HomeTab({ onTab, staffToken }: Props) {
  return (
    <div className="gp-stack">
      <section className="gp-welcome">
        <p className="gp-kicker">Welcome to the canyon rim</p>
        <h1>{PARK_NAME}</h1>
        <p className="gp-address">{FULL_ADDRESS}</p>
        <a className="gp-btn gp-btn-primary" href={PHONE_TEL}>
          <IconPhone />
          Call {PHONE_DISPLAY}
        </a>
      </section>

      <section className="gp-card gp-card-accent">
        <div className="gp-card-head">
          <span className="gp-card-icon">
            <IconPin />
          </span>
          <div>
            <h2>One-tap navigation</h2>
            <p>Turn-by-turn directions to {FULL_ADDRESS}.</p>
          </div>
        </div>
        <div className="gp-btn-row">
          <a className="gp-btn gp-btn-forest" href={GOOGLE_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer">
            Google Maps
            <IconExternal size={16} />
          </a>
          <a className="gp-btn gp-btn-ghost" href={APPLE_MAPS_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer">
            Apple Maps
            <IconExternal size={16} />
          </a>
        </div>
      </section>

      <section className="gp-card">
        <div className="gp-card-head">
          <span className="gp-card-icon">
            <IconKey />
          </span>
          <div>
            <h2>Reservation &amp; stay</h2>
            <p>Manage an existing booking, or extend your stay.</p>
          </div>
        </div>
        <a className="gp-btn gp-btn-primary" href={FIREFLY_GUEST_PORTAL_URL} target="_blank" rel="noopener noreferrer">
          Manage your stay
          <IconExternal size={16} />
        </a>
        <a className="gp-btn gp-btn-ghost" href={FIREFLY_RESERVE_URL} target="_blank" rel="noopener noreferrer">
          Book or extend on Firefly
          <IconExternal size={16} />
        </a>
        <a
          className="gp-btn gp-btn-ghost"
          href="/guest#policies"
          data-cta="guest_home_read_sign_rules"
          onClick={(event) => {
            event.preventDefault();
            onTab('policies');
          }}
        >
          Read &amp; sign park rules
        </a>
      </section>

      {guestSigninEnabled() ? <GuestStaysCard /> : null}

      {staffToken ? <StaffLookupCard token={staffToken} /> : <FindReservationCard />}

      <section>
        <h2 className="gp-section-label">Quick actions</h2>
        <div className="gp-tiles">
          <button type="button" className="gp-tile" onClick={() => onTab('policies')}>
            <IconPolicy />
            <span>Read and sign park rules</span>
          </button>
          <button type="button" className="gp-tile" onClick={() => onTab('requests')}>
            <IconWrench />
            <span>Report a maintenance issue</span>
          </button>
          <button type="button" className="gp-tile" onClick={() => onTab('feedback')}>
            <IconMessage />
            <span>Message the office</span>
          </button>
          <a className="gp-tile" href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer">
            <IconStar />
            <span>Leave a Google Review</span>
          </a>
          <a className="gp-tile" href="/park-map" target="_blank" rel="noopener noreferrer">
            <IconMap />
            <span>Park map</span>
          </a>
          <button type="button" className="gp-tile gp-tile-wide" onClick={() => onTab('explore')}>
            <IconTrail />
            <span>Things to do nearby</span>
          </button>
        </div>
      </section>

      <section className="gp-card">
        <h2 className="gp-section-label gp-section-label-in">Stay essentials</h2>
        <details className="gp-details">
          <summary>
            <IconClock />
            Office hours &amp; check-in
            <IconChevron />
          </summary>
          <div>
            <p>
              <strong>Office hours</strong>
            </p>
            <p>{OFFICE_HOURS_BUSY}</p>
            <p>{OFFICE_HOURS_OFFSEASON}</p>
            <p>The RV park is open 365 days a year.</p>
            <p>
              Check-in {CHECK_IN}. Check-out {CHECK_OUT}.
            </p>
            <p>
              After hours, call <a href={PHONE_TEL}>{PHONE_DISPLAY}</a> for urgent water or power issues.
            </p>
          </div>
        </details>
        <a className="gp-row-link" href="/park-policies" target="_blank" rel="noopener noreferrer">
          <IconPolicy />
          Full park rules page
          <IconChevron />
        </a>
        <a className="gp-row-link" href={PHONE_TEL}>
          <IconPhone />
          Call the office
          <IconChevron />
        </a>
      </section>
    </div>
  );
}
