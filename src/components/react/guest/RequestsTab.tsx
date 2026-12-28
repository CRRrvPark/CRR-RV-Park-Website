import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import {
  HONEYPOT_FIELD,
  MAX_PHOTO_BYTES,
  REQUEST_CATEGORIES,
  URGENCIES,
  type RequestCategoryId,
  type UrgencyId,
} from '@lib/guest-portal-options';
import { IconCamera, IconCheck, IconClose, IconPhone } from './icons';

interface SubmitResult {
  ok: boolean;
  referenceId?: string;
  error?: string;
}

export function RequestsTab() {
  const [category, setCategory] = useState<RequestCategoryId | ''>('');
  const [urgency, setUrgency] = useState<UrgencyId | ''>('');
  const [preview, setPreview] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function onPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      clearPhoto();
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setResult({ ok: false, error: 'Photos must be 5 MB or smaller.' });
      clearPhoto();
      return;
    }
    setPhotoName(file.name);
    const url = URL.createObjectURL(file);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
  }

  function clearPhoto() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setPhotoName('');
    if (fileRef.current) fileRef.current.value = '';
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    setBusy(true);
    try {
      const res = await fetch('/api/guest/request', {
        method: 'POST',
        body: new FormData(event.currentTarget),
      });
      const data = (await res.json().catch(() => ({}))) as SubmitResult & { error?: string };
      if (!res.ok) {
        setResult({ ok: false, error: data.error || 'Could not send your request. Please call the office.' });
        return;
      }
      setResult({ ok: true, referenceId: data.referenceId });
      event.currentTarget.reset();
      setCategory('');
      setUrgency('');
      clearPhoto();
    } catch {
      setResult({ ok: false, error: `Network error. Please call ${PHONE_DISPLAY}.` });
    } finally {
      setBusy(false);
    }
  }

  if (result?.ok) {
    return (
      <div className="gp-stack">
        <div className="gp-success">
          <span className="gp-success-mark">
            <IconCheck />
          </span>
          <h1>Request sent</h1>
          <p>The office has your note. Keep this reference if you call to follow up.</p>
          <p className="gp-ref">{result.referenceId}</p>
          <button type="button" className="gp-btn gp-btn-primary" onClick={() => setResult(null)}>
            Send another request
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="gp-stack">
      <header className="gp-tab-intro">
        <p className="gp-kicker">We’re here</p>
        <h1>Report an issue</h1>
        <p>Tell us what’s going on. We’ll get it to the office.</p>
      </header>

      <form className="gp-form" onSubmit={(e) => void onSubmit(e)} data-clarity-mask="true">
        <input className="gp-honeypot" type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />

        <fieldset className="gp-fieldset" data-clarity-mask="true">
          <legend>Category</legend>
          <div className="gp-chips">
            {REQUEST_CATEGORIES.map((item) => (
              <label key={item.id} className={category === item.id ? 'is-on' : undefined}>
                <input
                  type="radio"
                  name="category"
                  value={item.id}
                  checked={category === item.id}
                  onChange={() => setCategory(item.id)}
                  required
                />
                {item.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="gp-fieldset" data-clarity-mask="true">
          <legend>When do you need help?</legend>
          <div className="gp-chips">
            {URGENCIES.map((item) => (
              <label key={item.id} className={urgency === item.id ? 'is-on' : undefined}>
                <input
                  type="radio"
                  name="urgency"
                  value={item.id}
                  checked={urgency === item.id}
                  onChange={() => setUrgency(item.id)}
                  required
                />
                {item.label}
              </label>
            ))}
          </div>
          {urgency === 'urgent' && (
            <p className="gp-note">
              For an active water or power emergency, calling{' '}
              <a href={PHONE_TEL}>{PHONE_DISPLAY}</a> is fastest.
            </p>
          )}
        </fieldset>

        <label className="gp-field" data-clarity-mask="true">
          <span>Site number <em>optional</em></span>
          <input type="text" name="siteNumber" autoComplete="off" placeholder="A12, T3…" />
        </label>
        <label className="gp-field" data-clarity-mask="true">
          <span>Your name <em>optional</em></span>
          <input type="text" name="guestName" autoComplete="name" />
        </label>
        <label className="gp-field" data-clarity-mask="true">
          <span>Email or phone <em>optional, for follow-up</em></span>
          <input type="text" name="contact" autoComplete="email" inputMode="email" />
        </label>
        <label className="gp-field" data-clarity-mask="true">
          <span>What happened?</span>
          <textarea name="description" required minLength={8} rows={5} placeholder="A short description is enough." />
        </label>

        <div className="gp-photo" data-clarity-mask="true">
          <span className="gp-field-label">Photo <em>optional, up to 5 MB</em></span>
          {preview ? (
            <div className="gp-photo-preview">
              <img src={preview} alt={photoName || 'Attached photo'} />
              <button type="button" className="gp-btn gp-btn-ghost" onClick={clearPhoto}>
                <IconClose size={16} />
                Remove photo
              </button>
            </div>
          ) : (
            <button type="button" className="gp-photo-add" onClick={() => fileRef.current?.click()}>
              <IconCamera />
              Add a photo
            </button>
          )}
          <input
            ref={fileRef}
            className="gp-file"
            type="file"
            name="photo"
            accept="image/*"
            onChange={onPhoto}
          />
        </div>

        {result?.error && <p className="gp-error" role="alert">{result.error}</p>}

        <button type="submit" className="gp-btn gp-btn-primary" disabled={busy}>
          {busy ? 'Sending…' : 'Send to the office'}
        </button>
        <a className="gp-text-link" href={PHONE_TEL}>
          <IconPhone size={16} />
          Or call {PHONE_DISPLAY}
        </a>
      </form>
    </div>
  );
}
