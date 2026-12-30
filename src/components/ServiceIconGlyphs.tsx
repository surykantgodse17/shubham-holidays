type GlyphProps = { className?: string };

/** Lightweight inline SVG glyphs — shared 48×48 artboard, purple/gold 3D tile drawn in CSS. */
export function ServiceGlyphFlight({ className }: GlyphProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      <path
        fill="currentColor"
        d="M24 8 14 22h6l-2 14 6-8 6 8-2-14h6L24 8Z"
        opacity="0.95"
      />
      <path fill="#fff" d="M22 20h4v2h-4z" opacity="0.35" />
    </svg>
  );
}

export function ServiceGlyphBus({ className }: GlyphProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      <rect x="10" y="14" width="28" height="20" rx="5" fill="currentColor" />
      <rect x="14" y="18" width="8" height="7" rx="1.5" fill="#fff" opacity="0.9" />
      <rect x="26" y="18" width="8" height="7" rx="1.5" fill="#fff" opacity="0.9" />
      <circle cx="16" cy="36" r="3.5" fill="currentColor" />
      <circle cx="32" cy="36" r="3.5" fill="currentColor" />
      <path fill="#fff" d="M18 12h12v3H18z" opacity="0.4" />
    </svg>
  );
}

export function ServiceGlyphHotel({ className }: GlyphProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      <path
        fill="currentColor"
        d="M10 36V16l14-6 14 6v20H10Zm4-4h20V19l-10-4.2L14 19v13Z"
      />
      <rect x="20" y="26" width="8" height="10" rx="1" fill="#fff" opacity="0.85" />
      <path fill="#fff" d="M14 14h4v4h-4zM30 14h4v4h-4z" opacity="0.35" />
    </svg>
  );
}

export function ServiceGlyphMobile({ className }: GlyphProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      <rect x="16" y="8" width="16" height="32" rx="4" fill="currentColor" />
      <rect x="19" y="12" width="10" height="20" rx="1.5" fill="#fff" opacity="0.9" />
      <circle cx="24" cy="36" r="2" fill="#fff" opacity="0.7" />
      <path fill="#fff" d="M20 10h8v2h-8z" opacity="0.35" />
    </svg>
  );
}

export function ServiceGlyphGas({ className }: GlyphProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      <path
        fill="currentColor"
        d="M24 6c-2 6-8 8-8 16a8 8 0 1 0 16 0c0-8-6-10-8-16Z"
      />
      <ellipse cx="24" cy="34" rx="5" ry="2.5" fill="#fff" opacity="0.35" />
      <path fill="#fff" d="M22 18h4v10h-4z" opacity="0.5" />
    </svg>
  );
}

export function ServiceGlyphDth({ className }: GlyphProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      <rect x="8" y="14" width="32" height="20" rx="4" fill="currentColor" />
      <path fill="#fff" d="M14 20h20v2H14zm0 5h14v2H14zm0 5h10v2H14z" opacity="0.85" />
      <path
        stroke="currentColor"
        strokeWidth="2.5"
        fill="none"
        d="M24 8v4M30 9l-2 3.5M18 9l2 3.5"
        opacity="0.6"
      />
    </svg>
  );
}

export function ServiceGlyphElectricity({ className }: GlyphProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      <path fill="currentColor" d="M26 6 14 26h9l-1 16 16-24H28l-2-12Z" />
      <path fill="#fff" d="M22 14h4v6h-4z" opacity="0.35" />
    </svg>
  );
}

export function ServiceGlyphWater({ className }: GlyphProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      <path
        fill="currentColor"
        d="M24 8c-6 10-12 14-12 22a12 12 0 0 0 24 0c0-8-6-12-12-22Z"
      />
      <path
        fill="#fff"
        d="M20 28c1.5 2.5 4 3 6 2s3-4 1.5-6c-1-1.5-2.5-1-3.5.5S21 26 20 28Z"
        opacity="0.45"
      />
    </svg>
  );
}

export function ServiceGlyphFastag({ className }: GlyphProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      <rect x="8" y="16" width="32" height="16" rx="4" fill="currentColor" />
      <rect x="12" y="20" width="10" height="8" rx="1.5" fill="#fff" opacity="0.9" />
      <path fill="#fff" d="M26 22h10v1.5H26zm0 3.5h8v1.5H26z" opacity="0.75" />
      <path fill="currentColor" d="M34 10h3v6h-3zm-18 0h3v6h-3z" opacity="0.55" />
    </svg>
  );
}