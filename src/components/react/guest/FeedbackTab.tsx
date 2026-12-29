import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { GOOGLE_REVIEWS_URL, PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import { FEEDBACK_TOPICS, HONEYPOT_FIELD, type FeedbackTopicId } from '@lib/guest-portal-options';
import {
  guestSubmitFingerprint,
  IDEMPOTENCY_FIELD,
  nextIdempotencyKey,
} from '@lib/guest-submit-client';
import { trackGuestMetric } from '@lib/guest-metrics-client';
import { IconExternal, IconStar } from './icons';
import {
  GuestSendButton,
  GuestSubmitError,
  GuestSubmitSuccess,
  guestSubmitError,
} from './GuestSubmitStatus';

interface SubmitResult {
  ok: boolean;
  referenceId?: string;
  error?: string;
}

export function FeedbackTab() {
  const [topic, setTopic] = useState<FeedbackTopicId | ''>('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const sendingRef = useRef(false);
  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  function resetForm() {
    sendingRef.current = false;
    idempotencyRef.current = null;
    setBusy(false);
    setResult(null);
    setTopic('');
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current) return;
    sendingRef.current = true;
    setBusy(true);
    setResult(null);

    const form = event.currentTarget;
    const data = new FormData(form);
    const fingerprint = guestSubmitFingerprint([
      String(data.get('topic') || ''),
      String(data.get('guestName') || ''),
      String(data.get('contact') || ''),
      String(data.get('message') || ''),
      String(data.get('siteNumber') || ''),
    ]);
    idempotencyRef.current = nextIdempotencyKey(idempotencyRef.current, fingerprint);
    data.set(IDEMPOTENCY_FIELD, idempotencyRef.current.key);

    try {
      const res = await fetch('/api/guest/feedback', {
        method: 'POST',
        body: data,
      });
      const payload = (await res.json().catch(() => ({}))) as SubmitResult & { error?: string };
      if (!res.ok) {
        sendingRef.current = false;
        setBusy(false);
        setResult({
          ok: false,
          error: guestSubmitError('Could not send your message.', payload.error),
        });
        return;
      }
      trackGuestMetric('feedback_submitted');
      setResult({ ok: true, referenceId: payload.referenceId });
      form.reset();
      setTopic('');
    } catch {
      sendingRef.current = false;
      setBusy(false);
      setResult({ ok: false, error: `Network error. Please call ${PHONE_DISPLAY}.` });
    }
  }

  function onFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (sendingRef.current && event.key === 'Enter') {
      event.preventDefault();
    }
  }

  return (
    <div className="gp-stack">
      <header className="gp-tab-intro">
        <p className="gp-kicker">Honest notes welcome</p>
        <h1>Feedback</h1>
        <p>Public reviews go straight to Google. Private notes come to the office.</p>
      </header>

      <a className="gp-card gp-card-review" href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer">
        <span className="gp-card-icon">
          <IconStar />
        </span>
        <div>
          <h2>Leave a Google Review</h2>
          <p>Opens Google. Every guest is invited — we never filter by rating.</p>
        </div>
        <IconExternal />
      </a>

      {result?.ok ? (
        <GuestSubmitSuccess
          title="Message received — thank you!"
          referenceId={result.referenceId}
          againLabel="Send another message"
          onAgain={resetForm}
        />
      ) : (
        <form
          className="gp-form gp-card"
          onSubmit={(e) => void onSubmit(e)}
          onKeyDown={onFormKeyDown}
          data-clarity-mask="true"
        >
          <h2 className="gp-form-title">Message the office or share feedback</h2>
          <p className="gp-form-lede">Good or bad, we read every note. This stays with the park — it is not a public review.</p>

          <input className="gp-honeypot" type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />

          <fieldset className="gp-fieldset" data-clarity-mask="true">
            <legend>Topic</legend>
            <div className="gp-chips">
              {FEEDBACK_TOPICS.map((item) => (
                <label key={item.id} className={topic === item.id ? 'is-on' : undefined}>
                  <input
                    type="radio"
                    name="topic"
                    value={item.id}
                    checked={topic === item.id}
                    onChange={() => setTopic(item.id)}
                    required
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="gp-field" data-clarity-mask="true">
            <span>Site number <em>optional</em></span>
            <input type="text" name="siteNumber" autoComplete="off" />
          </label>
          <label className="gp-field" data-clarity-mask="true">
            <span>Your name <em>optional</em></span>
            <input type="text" name="guestName" autoComplete="name" />
          </label>
          <label className="gp-field" data-clarity-mask="true">
            <span>Email or phone <em>optional</em></span>
            <input type="text" name="contact" autoComplete="email" inputMode="email" />
          </label>
          <label className="gp-field" data-clarity-mask="true">
            <span>Message</span>
            <textarea name="message" required minLength={8} rows={5} placeholder="Ask a question or tell us how the stay is going." />
          </label>

          {result?.error && <GuestSubmitError message={result.error} />}

          <GuestSendButton busy={busy} idleLabel="Send to the office" />
          <p className="gp-fine">
            Prefer to talk? Call <a href={PHONE_TEL}>{PHONE_DISPLAY}</a>.
          </p>
        </form>
      )}
    </div>
  );
}
