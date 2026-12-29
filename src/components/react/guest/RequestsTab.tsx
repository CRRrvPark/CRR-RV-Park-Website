import { useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import {
  HONEYPOT_FIELD,
  MAX_PHOTO_BYTES,
  REQUEST_CATEGORIES,
  URGENCIES,
  type RequestCategoryId,
  type UrgencyId,
} from '@lib/guest-portal-options';
import {
  guestSubmitFingerprint,
  IDEMPOTENCY_FIELD,
  nextIdempotencyKey,
} from '@lib/guest-submit-client';
import { trackGuestMetric } from '@lib/guest-metrics-client';
import { IconCamera, IconClose, IconPhone } from './icons';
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

export function RequestsTab() {
  const [category, setCategory] = useState<RequestCategoryId | ''>('');
  const [urgency, setUrgency] = useState<UrgencyId | ''>('');
  const [preview, setPreview] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sendingRef = useRef(false);
  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null);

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

  function resetForm() {
    sendingRef.current = false;
    idempotencyRef.current = null;
    setBusy(false);
    setResult(null);
    setCategory('');
    setUrgency('');
    clearPhoto();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current) return;
    sendingRef.current = true;
    setBusy(true);
    setResult(null);

    const form = event.currentTarget;
    const data = new FormData(form);
    const photo = data.get('photo');
    const photoPart =
      photo instanceof File && photo.size > 0 ? `${photo.name}:${photo.size}:${photo.lastModified}` : '';
    const fingerprint = guestSubmitFingerprint([
      String(data.get('category') || ''),
      String(data.get('urgency') || ''),
      String(data.get('guestName') || ''),
      String(data.get('contact') || ''),
      String(data.get('description') || ''),
      String(data.get('siteNumber') || ''),
      photoPart,
    ]);
    idempotencyRef.current = nextIdempotencyKey(idempotencyRef.current, fingerprint);
    data.set(IDEMPOTENCY_FIELD, idempotencyRef.current.key);

    try {
      const res = await fetch('/api/guest/request', {
        method: 'POST',
        body: data,
      });
      const payload = (await res.json().catch(() => ({}))) as SubmitResult & { error?: string };
      if (!res.ok) {
        sendingRef.current = false;
        setBusy(false);
        setResult({
          ok: false,
          error: guestSubmitError('Could not send your request.', payload.error),
        });
        return;
      }
      trackGuestMetric('request_submitted');
      setResult({ ok: true, referenceId: payload.referenceId });
      form.reset();
      setCategory('');
      setUrgency('');
      clearPhoto();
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

  if (result?.ok) {
    return (
      <div className="gp-stack">
        <GuestSubmitSuccess
          title="Request received — thank you!"
          referenceId={result.referenceId}
          againLabel="Send another request"
          onAgain={resetForm}
        />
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

      <form
        className="gp-form"
        onSubmit={(e) => void onSubmit(e)}
        onKeyDown={onFormKeyDown}
        data-clarity-mask="true"
      >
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

        {result?.error && <GuestSubmitError message={result.error} />}

        <GuestSendButton busy={busy} idleLabel="Send to the office" />
        <a className="gp-text-link" href={PHONE_TEL}>
          <IconPhone size={16} />
          Or call {PHONE_DISPLAY}
        </a>
      </form>
    </div>
  );
}
