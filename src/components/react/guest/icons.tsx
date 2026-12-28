import type { ReactNode } from 'react';

interface IconProps {
  size?: number;
}

function glyph(d: ReactNode, size = 22) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {d}
    </svg>
  );
}

export function IconHome({ size }: IconProps) {
  return glyph(
    <>
      <path d="M4 11.5 12 4l8 7.5" />
      <path d="M6.5 10.5V20h11V10.5" />
    </>,
    size,
  );
}

export function IconCompass({ size }: IconProps) {
  return glyph(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m16 8-2.2 6.2L8 16l2.2-6.2L16 8Z" />
    </>,
    size,
  );
}

export function IconWrench({ size }: IconProps) {
  return glyph(
    <>
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4L15.5 12 12 8.5l2.7-2.2Z" />
    </>,
    size,
  );
}

export function IconMessage({ size }: IconProps) {
  return glyph(<path d="M5 6h14v10H8l-3 3V6Z" />, size);
}

export function IconPhone({ size }: IconProps) {
  return glyph(
    <path d="M7 3.5h3.2l1 3.2-2 1.2a12 12 0 0 0 5.9 5.9l1.2-2 3.2 1V17a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 5.5 6.6 1.5 1.5 0 0 1 7 3.5Z" />,
    size,
  );
}

export function IconPin({ size }: IconProps) {
  return glyph(
    <>
      <path d="M12 21s6-5.4 6-10a6 6 0 1 0-12 0c0 4.6 6 10 6 10Z" />
      <circle cx="12" cy="11" r="1.8" />
    </>,
    size,
  );
}

export function IconStar({ size }: IconProps) {
  return glyph(
    <path d="m12 3.5 2.4 5 5.5.7-4 3.8 1 5.5L12 16.2 7.1 18.5l1-5.5-4-3.8 5.5-.7L12 3.5Z" />,
    size,
  );
}

export function IconMap({ size }: IconProps) {
  return glyph(
    <>
      <path d="m3.5 7 5.5-2.5 6 2.5 5.5-2.5V17l-5.5 2.5-6-2.5L3.5 19.5V7Z" />
      <path d="M9 4.5v12.5M15 7v12.5" />
    </>,
    size,
  );
}

export function IconTrail({ size }: IconProps) {
  return glyph(
    <>
      <path d="M4 18c2-4 4-6 8-6s6 2 8 6" />
      <path d="M8 8.5c1.2-2 2.6-3 4-3s2.8 1 4 3" />
      <circle cx="12" cy="5" r="1.4" />
    </>,
    size,
  );
}

export function IconFork({ size }: IconProps) {
  return glyph(
    <>
      <path d="M8 4v7M6 4v4.5a2 2 0 0 0 4 0V4M8 11v9" />
      <path d="M16 4v16M14.5 4c0 2.2 3 2.2 3 4.5V10" />
    </>,
    size,
  );
}

export function IconCalendar({ size }: IconProps) {
  return glyph(
    <>
      <rect x="4" y="5.5" width="16" height="14" rx="2" />
      <path d="M8 3.5v4M16 3.5v4M4 10h16" />
    </>,
    size,
  );
}

export function IconRegion({ size }: IconProps) {
  return glyph(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 12h17M12 3.5c2.4 2.8 3.6 5.6 3.6 8.5S14.4 17.7 12 20.5C9.6 17.7 8.4 14.9 8.4 12S9.6 6.3 12 3.5Z" />
    </>,
    size,
  );
}

export function IconKey({ size }: IconProps) {
  return glyph(
    <>
      <circle cx="8" cy="14" r="3.2" />
      <path d="M10.8 12.2 20 3.5M16.5 4.2l3 3" />
    </>,
    size,
  );
}

export function IconChevron({ size }: IconProps) {
  return glyph(<path d="m9 6 6 6-6 6" />, size);
}

export function IconClose({ size }: IconProps) {
  return glyph(
    <>
      <path d="M6 6 18 18" />
      <path d="M18 6 6 18" />
    </>,
    size,
  );
}

export function IconDownload({ size }: IconProps) {
  return glyph(
    <>
      <path d="M12 4v11" />
      <path d="m8 11 4 4 4-4" />
      <path d="M5 19h14" />
    </>,
    size,
  );
}

export function IconCheck({ size }: IconProps) {
  return glyph(<path d="m5 12.5 5 5 9-11" />, size);
}

export function IconCamera({ size }: IconProps) {
  return glyph(
    <>
      <path d="M8 7.5 9.2 5.5h5.6L16 7.5h2.5A1.5 1.5 0 0 1 20 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5V9A1.5 1.5 0 0 1 5.5 7.5H8Z" />
      <circle cx="12" cy="13" r="3" />
    </>,
    size,
  );
}

export function IconExternal({ size }: IconProps) {
  return glyph(
    <>
      <path d="M14 5h5v5" />
      <path d="M13 11 19 5" />
      <path d="M17 13.5V18a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4.5" />
    </>,
    size,
  );
}

export function IconClock({ size }: IconProps) {
  return glyph(
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3.2 2" />
    </>,
    size,
  );
}

export function IconPolicy({ size }: IconProps) {
  return glyph(
    <>
      <path d="M8 4.5h6l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-8.5A1.5 1.5 0 0 1 6.5 19V6A1.5 1.5 0 0 1 8 4.5Z" />
      <path d="M14 4.5V9h4.5M9 13h6M9 16.5h4" />
    </>,
    size,
  );
}
