/**
 * Send an office email, optionally with attachments.
 *
 * Prefers Resend (RESEND_API_KEY). Falls back to SMTP when SMTP_HOST +
 * SMTP_USER + SMTP_PASS are set (Zoho / Google / Microsoft app passwords).
 */

import nodemailer from 'nodemailer';

export class MailNotConfiguredError extends Error {
  constructor() {
    super('No mailer configured. Set RESEND_API_KEY, or SMTP_HOST + SMTP_USER + SMTP_PASS.');
    this.name = 'MailNotConfiguredError';
  }
}

function env(name: string): string | undefined {
  const fromProcess = typeof process !== 'undefined' ? process.env[name] : undefined;
  if (fromProcess) return fromProcess;
  try {
    return (import.meta.env as Record<string, string | undefined>)[name];
  } catch {
    return undefined;
  }
}

export interface OfficeAttachment {
  filename: string;
  content: Uint8Array;
  contentType?: string;
  contentId?: string;
}

export interface OfficeEmail {
  to: string | string[];
  from: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  attachments?: OfficeAttachment[];
}

export interface PdfEmail {
  to: string | string[];
  from: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  filename: string;
  pdf: Uint8Array;
}

export async function sendOfficeEmail(msg: OfficeEmail): Promise<{ provider: 'resend' | 'smtp' }> {
  const resendKey = env('RESEND_API_KEY');
  if (resendKey) {
    await sendViaResend(resendKey, msg);
    return { provider: 'resend' };
  }
  const host = env('SMTP_HOST');
  const user = env('SMTP_USER');
  const pass = env('SMTP_PASS');
  if (host && user && pass) {
    await sendViaSmtp(msg, host, user, pass);
    return { provider: 'smtp' };
  }
  throw new MailNotConfiguredError();
}

export async function sendPdfEmail(msg: PdfEmail): Promise<{ provider: 'resend' | 'smtp' }> {
  return sendOfficeEmail({
    to: msg.to,
    from: msg.from,
    replyTo: msg.replyTo,
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
    attachments: [{ filename: msg.filename, content: msg.pdf, contentType: 'application/pdf' }],
  });
}

async function sendViaResend(apiKey: string, msg: OfficeEmail): Promise<void> {
  const to = Array.isArray(msg.to) ? msg.to : [msg.to];
  const attachments = (msg.attachments || []).map((att) => ({
    filename: att.filename,
    content: Buffer.from(att.content).toString('base64'),
    content_type: att.contentType,
    content_id: att.contentId,
  }));
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: msg.from.includes('<') ? msg.from : `CRR RV Park <${msg.from}>`,
      to,
      reply_to: msg.replyTo || undefined,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      attachments: attachments.length ? attachments : undefined,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Resend ${res.status}: ${body.slice(0, 400)}`);
  }
}

async function sendViaSmtp(msg: OfficeEmail, host: string, user: string, pass: string): Promise<void> {
  const port = Number(env('SMTP_PORT') || '465');
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  await transporter.sendMail({
    from: msg.from.includes('<') ? msg.from : `CRR RV Park <${msg.from}>`,
    to: msg.to,
    replyTo: msg.replyTo,
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
    attachments: (msg.attachments || []).map((att) => ({
      filename: att.filename,
      content: Buffer.from(att.content),
      contentType: att.contentType,
      cid: att.contentId,
    })),
  });
}

export function officeInbox(): string {
  return env('APPLICATIONS_EMAIL_TO') || env('ADMIN_EMAIL_FROM') || '';
}

/** Guest-portal mail always has a destination, even if env is sparse. */
export function guestOfficeInbox(): string {
  return env('GUEST_EMAIL_TO') || env('APPLICATIONS_EMAIL_TO') || env('ADMIN_EMAIL_FROM') || 'rvpark@crookedriverranch.com';
}

export function mailFrom(): string {
  return env('MAIL_FROM') || env('ADMIN_EMAIL_FROM') || 'rvpark@crookedriverranch.com';
}
