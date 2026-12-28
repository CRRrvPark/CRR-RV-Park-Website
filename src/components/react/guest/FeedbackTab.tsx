import { useState, type FormEvent } from 'react';
import { GOOGLE_REVIEWS_URL, PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import { FEEDBACK_TOPICS, HONEYPOT_FIELD, type FeedbackTopicId } from '@lib/guest-portal-options';
import { IconCheck, IconExternal, IconStar } from './icons';

interface SubmitResult {
  ok: boolean;
  referenceId?: string;
  error?: string;
}

export function FeedbackTab() {
  const [topic, setTopic] = useState<FeedbackTopicId | ''>('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    setBusy(true);
    try {
      const res = await fetch('/api/guest/feedback', {
        method: 'POST',
        body: new FormData(event.currentTarget),
      });
      const data = (await res.json().catch(() => ({}))) as SubmitResult & { error?: string };
      if (!res.ok) {
        setResult({ ok: false, error: data.error || 'Could not send your message. Please call the office.' });
        return;
      }
      setResult({ ok: true, referenceId: data.referenceId });
      event.currentTarget.reset();
      setTopic('');
    } catch {
      setResult({ ok: false, error: `Network error. Please call ${PHONE_DISPLAY}.` });
    } finally {
      setBusy(false);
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
        <div className="gp-success">
          <span className="gp-success-mark">
            <IconCheck />
          </span>
          <h2>Message received</h2>
          <p>We read every note. Keep this reference if you need to follow up.</p>
          <p className="gp-ref">{result.referenceId}</p>
          <button type="button" className="gp-btn gp-btn-primary" onClick={() => setResult(null)}>
            Send another message
          </button>
        </div>
      ) : (
        <form className="gp-form gp-card" onSubmit={(e) => void onSubmit(e)} data-clarity-mask="true">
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

          {result?.error && <p className="gp-error" role="alert">{result.error}</p>}

          <button type="submit" className="gp-btn gp-btn-primary" disabled={busy}>
            {busy ? 'Sending…' : 'Send to the office'}
          </button>
          <p className="gp-fine">
            Prefer to talk? Call <a href={PHONE_TEL}>{PHONE_DISPLAY}</a>.
          </p>
        </form>
      )}
    </div>
  );
}
