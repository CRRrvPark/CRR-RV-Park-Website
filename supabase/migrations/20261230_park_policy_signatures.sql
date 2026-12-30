-- ============================================================================
-- 20261230_park_policy_signatures.sql — Guest policy acknowledgements
-- ============================================================================
-- Additive only. Creates two new tables; does not alter or drop existing ones.
--
-- park_policies              CMS-editable rules guests sign in /guest
-- guest_policy_signatures    signed acknowledgements (PNG + agreed versions)
--
-- RLS is enabled with no anon/authenticated policies. Public reads and
-- signature inserts go through Netlify functions using the service-role key.
-- ============================================================================

create table if not exists park_policies (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  title         text not null,
  body          text not null,
  version       integer not null default 1,
  active        boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists guest_policy_signatures (
  id                 uuid primary key default gen_random_uuid(),
  reference_id       text not null unique,
  guest_name         text not null,
  site_number        text not null,
  arrival_date       date not null,
  guest_email        text,
  policies_agreed    jsonb not null,
  signature_png      bytea not null,
  signed_at          timestamptz not null default now(),
  emailed_office     boolean not null default false,
  emailed_guest      boolean not null default false
);

create index if not exists idx_park_policies_active_sort
  on park_policies (active, sort_order, title);
create index if not exists idx_guest_policy_signatures_signed
  on guest_policy_signatures (signed_at desc);
create index if not exists idx_guest_policy_signatures_site
  on guest_policy_signatures (site_number, signed_at desc);

alter table park_policies enable row level security;
alter table guest_policy_signatures enable row level security;

-- Intentionally no GRANT/policies for anon or authenticated.

insert into park_policies (slug, title, body, version, active, sort_order)
values
  (
    $slug$arrival-and-departure-times$slug$,
    $policy$Arrival and departure times.$policy$,
    $policy$Check-in: 2:00 PM. Check-out: 12:00 Noon.

Property owners in good standing may use the RV Park at property owner rates. All persons must comply with seasons, overnight length-of-stay limits, and check-in/check-out times. All persons shall observe posted signs, posted notices, and instructions from park employees. The registered guest is financially responsible for all individuals and pets at their site and for any damage caused to the park.$policy$,
    1, true, 10
  ),
  (
    $slug$use-at-your-own-risk$slug$,
    $policy$Use at your own risk.$policy$,
    $policy$All persons using the facilities do so at their own risk. The RV Park is not responsible for accidents due to wind, fire, theft, natural disasters, or personal negligence. The park is located adjacent to a golf course, and guests acknowledge the risk of golf balls entering the RV park with the potential of causing bodily injury or property damage. Guests assume such risks and agree to hold Crooked River Ranch C&MA harmless.$policy$,
    1, true, 20
  ),
  (
    $slug$no-wood-or-charcoal-fires$slug$,
    $policy$No wood or charcoal fires.$policy$,
    $policy$Due to extreme fire danger, no wood or charcoal fires are allowed at any time. All BBQs must be propane or electric. Propane fire pits are permitted, but flames cannot exceed 4 inches. This rule is enforced year-round.$policy$,
    1, true, 30
  ),
  (
    $slug$waste-disposal-rules$slug$,
    $policy$Waste disposal rules.$policy$,
    $policy$The dump station is available for a fee. Recreational vehicle sewage and gray water holding tank contents must be disposed of at the designated dump station only. No dumping household garbage — violators will be prosecuted. No washing RVs in the park.$policy$,
    1, true, 40
  ),
  (
    $slug$deposits-and-cancellations$slug$,
    $policy$Deposits and cancellations.$policy$,
    $policy$Deposits are required for all reservations and are non-refundable.

If you cannot make a scheduled reservation, we will make every effort to reschedule within the calendar year. Requests to cancel with over 72 hours' notice will only lose the deposit. Canceling without 72 hours' notice requires full payment of the existing reservation.

Requests to cancel reservations for a holiday weekend require 10 days' notice. Shortening days of a reservation can be made with 10 days' advance notice from the start of the reservation. No refunds for early departures for any reason.$policy$,
    1, true, 50
  ),
  (
    $slug$10-pm-to-7-am$slug$,
    $policy$10 PM to 7 AM.$policy$,
    $policy$No loud noises or music during quiet hours. Generators are not allowed at any time. Please be respectful of your neighbors.$policy$,
    1, true, 60
  ),
  (
    $slug$registered-guests-only$slug$,
    $policy$Registered guests only.$policy$,
    $policy$Parking in the RV Park is for registered guests only. Abandoning a vehicle or leaving one unattended for 72 hours or more without permission from the park manager is prohibited. Vehicles abandoned for 72 hours or more, or vehicles owned by a person who has been excluded from park property or who is in violation of criminal trespass, may be towed at the owner's expense.$policy$,
    1, true, 70
  ),
  (
    $slug$pets-are-welcome-with-conditions$slug$,
    $policy$Pets are welcome with conditions.$policy$,
    $policy$A handler is responsible for the behavior of their domestic animal and must keep it under physical control at all times — either confined or on a leash no longer than six feet. Animals may not be left outside the RV unattended.

Handlers must prevent barking, harassing, injuring, or intimidating people, wildlife, and other animals. Aggressive animals are not allowed. You must clean up after your pet immediately. Maximum two pets per site.$policy$,
    1, true, 80
  ),
  (
    $slug$rental-units-require-notice$slug$,
    $policy$Rental units require notice.$policy$,
    $policy$Rented RVs require notice to the RV Park Office. Renters are subject to an additional night charge if the RV is not removed by the noon checkout time.$policy$,
    1, true, 90
  ),
  (
    $slug$park-management-authority$slug$,
    $policy$Park management authority.$policy$,
    $policy$Management has sole discretion for enforcing and interpreting all RV park rules. RV Park management reserves the right to eject anyone in violation of these rules and regulations, or if their behavior disrupts other guests or appears threatening to guests or staff.

There are no refunds for voluntary departure, ejection, or acts of nature. Management reserves the right to amend, revise, or add to these rules at any time. A park manager or designated employee may take any action necessary to protect the safety or health of the public or to protect park resources.$policy$,
    1, true, 100
  )
on conflict (slug) do nothing;
