import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import { HONEYPOT_FIELD } from '@lib/guest-portal-options';
import { trackGuestMetric } from '@lib/guest-metrics-client';
import { PARK_POLICY_CLARIFICATION } from '@lib/park-policies-published';
import { SignaturePad } from './SignaturePad';
import {
  GuestSubmitError,
  GuestSubmitSuccess,
  guestSubmitError,
} from './GuestSubmitStatus';

interface GuestPolicy {
  id: string;
  title: string;
  body: string;
  version: number;
  sortOrder: number;
}

interface SubmitResult {
  ok: boolean;
  referenceId?: string;
  stored?: boolean;
  emailedOffice?: boolean;
  error?: string;
}

function ClarificationBody({ body }: { body: string }) {
  const parts = body.split(PHONE_DISPLAY);
  if (parts.length === 1) return <>{body}</>;
  return (
    <>
      {parts[0]}
      <a href={PHONE_TEL}>{PHONE_DISPLAY}</a>
      {parts.slice(1).join(PHONE_DISPLAY)}
    </>
  );
}

export function PoliciesTab() {
  const [policies, setPolicies] = useState<GuestPolicy[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [signature, setSignature] = useState<string | null>(null);
  const [guestName, setGuestName] = useState('');
  const [siteNumber, setSiteNumber] = useState('');
  const [arrivalDate, setArrivalDate] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [padKey, setPadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/guest/policies')
      .then(async (res) => {
        const payload = (await res.json().catch(() => ({}))) as { policies?: GuestPolicy[]; error?: string };
        if (!res.ok) throw new Error(payload.error || 'Could not load park policies.');
        if (!cancelled) setPolicies(payload.policies || []);
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allChecked = useMemo(() => {
    if (!policies || policies.length === 0) return false;
    return policies.every((policy) => checked[policy.id]);
  }, [policies, checked]);

  const canSubmit =
    Boolean(policies?.length) &&
    allChecked &&
    Boolean(signature) &&
    guestName.trim().length >= 2 &&
    siteNumber.trim().length > 0 &&
    Boolean(arrivalDate) &&
    !busy;

  function resetForm() {
    setChecked({});
    setSignature(null);
    setGuestName('');
    setSiteNumber('');
    setArrivalDate('');
    setGuestEmail('');
    setBusy(false);
    setResult(null);
    setPadKey((value) => value + 1);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || !policies || !signature) return;
    setBusy(true);
    setResult(null);
    const form = event.currentTarget;
    const honeypot = String(new FormData(form).get(HONEYPOT_FIELD) || '');
    try {
      const res = await fetch('/api/guest/policies/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestName,
          siteNumber,
          arrivalDate,
          guestEmail,
          acknowledgements: policies.map((policy) => ({ id: policy.id, version: policy.version })),
          signaturePng: signature,
          [HONEYPOT_FIELD]: honeypot,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as SubmitResult & { error?: string };
      if (!res.ok) {
        setBusy(false);
        setResult({
          ok: false,
          error: guestSubmitError('Could not save your signature.', payload.error),
        });
        return;
      }
      trackGuestMetric('policy_signed');
      setResult({
        ok: true,
        referenceId: payload.referenceId,
        stored: payload.stored,
        emailedOffice: payload.emailedOffice,
      });
    } catch {
      setBusy(false);
      setResult({ ok: false, error: `Network error. Please call ${PHONE_DISPLAY}.` });
    }
  }

  if (result?.ok) {
    return (
      <div className="gp-stack">
        <GuestSubmitSuccess
          title="Policies signed — thank you!"
          referenceId={result.referenceId}
          againLabel="Sign again"
          onAgain={resetForm}
          message="Keep this reference number. The park office has your signed copy. Download or print a copy for yourself."
        />
        {result.stored ? (
          <p className="gp-fine">Your signed copy is saved for the park office.</p>
        ) : null}
        <div className="gp-success-actions">
          <button type="button" className="gp-btn gp-btn-primary" onClick={() => window.print()}>
            Print copy
          </button>
          <button
            type="button"
            className="gp-btn gp-btn-ghost"
            onClick={() => {
              const lines = [
                'Crooked River Ranch RV Park — signed policies',
                result.referenceId ? `Reference: ${result.referenceId}` : '',
                `Name: ${guestName}`,
                `Site: ${siteNumber}`,
                `Arrival: ${arrivalDate}`,
                '',
                ...(policies || []).map((policy) => `Agreed: ${policy.title}`),
              ].filter(Boolean);
              const blob = new Blob([`${lines.join('\n')}\n`], { type: 'text/plain' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `${result.referenceId || 'signed-policies'}.txt`;
              link.click();
              URL.revokeObjectURL(url);
            }}
          >
            Download copy
          </button>
        </div>
        {result.emailedOffice === false ? (
          <p className="gp-fine">
            The office email copy could not be sent just now. Your signature is still saved. Call{' '}
            <a href={PHONE_TEL}>{PHONE_DISPLAY}</a> if you need help.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="gp-stack">
      <header className="gp-tab-intro">
        <p className="gp-kicker">Please read each rule</p>
        <h1>Park policies</h1>
        <p>Check each box, then sign with your finger. Large type, one step at a time.</p>
      </header>

      {loadError ? <GuestSubmitError message={loadError} /> : null}
      {!policies && !loadError ? <p className="gp-fine">Loading park policies…</p> : null}

      {policies && policies.length === 0 ? (
        <p className="gp-note">No park policies are posted yet. Please call the office.</p>
      ) : null}

      {policies && policies.length > 0 ? (
        <form className="gp-form" onSubmit={onSubmit}>
          <label className="gp-field" data-clarity-mask="true">
            <span>Your name</span>
            <input
              type="text"
              name="guestName"
              autoComplete="name"
              value={guestName}
              onChange={(event) => setGuestName(event.target.value)}
              required
            />
          </label>
          <label className="gp-field" data-clarity-mask="true">
            <span>Site number</span>
            <input
              type="text"
              name="siteNumber"
              autoComplete="off"
              inputMode="text"
              value={siteNumber}
              onChange={(event) => setSiteNumber(event.target.value)}
              required
            />
          </label>
          <label className="gp-field" data-clarity-mask="true">
            <span>Arrival date</span>
            <input
              type="date"
              name="arrivalDate"
              value={arrivalDate}
              onChange={(event) => setArrivalDate(event.target.value)}
              required
            />
          </label>
          <label className="gp-field" data-clarity-mask="true">
            <span>Email <em>optional, for the office</em></span>
            <input
              type="email"
              name="guestEmail"
              autoComplete="email"
              inputMode="email"
              value={guestEmail}
              onChange={(event) => setGuestEmail(event.target.value)}
            />
          </label>

          <div className="gp-honeypot" aria-hidden="true">
            <label>
              Website
              <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
            </label>
          </div>

          {policies.map((policy) => (
            <section key={policy.id} className="gp-card gp-policy-card">
              <h2>{policy.title}</h2>
              <p className="gp-policy-body">{policy.body}</p>
              <label className="gp-check">
                <input
                  type="checkbox"
                  checked={Boolean(checked[policy.id])}
                  onChange={(event) =>
                    setChecked((current) => ({ ...current, [policy.id]: event.target.checked }))
                  }
                />
                <span>I have read and agree to this policy.</span>
              </label>
            </section>
          ))}

          <p className="gp-note">
            <strong>{PARK_POLICY_CLARIFICATION.title}</strong>{' '}
            <ClarificationBody body={PARK_POLICY_CLARIFICATION.body} />
          </p>

          <section className="gp-card">
            <h2 className="gp-form-title">Sign here</h2>
            <p className="gp-form-lede">Use your finger on a phone, or a mouse on a computer.</p>
            <SignaturePad key={padKey} onChange={setSignature} />
          </section>

          {result?.error && <GuestSubmitError message={result.error} />}

          <button type="submit" className="gp-btn gp-btn-primary" disabled={!canSubmit} aria-busy={busy}>
            {busy ? (
              <>
                <span className="gp-spinner" aria-hidden="true" />
                Saving…
              </>
            ) : (
              'Submit signed policies'
            )}
          </button>
          <p className="gp-fine">
            The submit button stays off until every box is checked and a signature is drawn.
          </p>
        </form>
      ) : null}
    </div>
  );
}
