import { PHONE_DISPLAY, PHONE_TEL } from '@lib/park-facts';
import { IconCheck } from './icons';

export function GuestSendButton({
  busy,
  idleLabel,
}: {
  busy: boolean;
  idleLabel: string;
}) {
  return (
    <button type="submit" className="gp-btn gp-btn-primary" disabled={busy} aria-busy={busy}>
      {busy ? (
        <>
          <span className="gp-spinner" aria-hidden="true" />
          Sending…
        </>
      ) : (
        idleLabel
      )}
    </button>
  );
}

export function GuestSubmitSuccess({
  title,
  referenceId,
  againLabel,
  onAgain,
}: {
  title: string;
  referenceId?: string;
  againLabel: string;
  onAgain: () => void;
}) {
  return (
    <div className="gp-success" role="status" aria-live="polite">
      <span className="gp-success-mark">
        <IconCheck size={32} />
      </span>
      <h2>{title}</h2>
      {referenceId ? <p className="gp-ref">{referenceId}</p> : null}
      <p>The office will get back to you soon. No need to send again.</p>
      <button type="button" className="gp-again" onClick={onAgain}>
        {againLabel}
      </button>
    </div>
  );
}

export function guestSubmitError(fallback: string, detail?: string): string {
  return (detail || fallback).trim();
}

export function GuestSubmitError({ message }: { message: string }) {
  const alreadyHasPhone = message.includes(PHONE_DISPLAY);
  return (
    <p className="gp-error" role="alert">
      {message}
      {alreadyHasPhone ? null : (
        <>
          {' '}
          Please call <a href={PHONE_TEL}>{PHONE_DISPLAY}</a>.
        </>
      )}
    </p>
  );
}
