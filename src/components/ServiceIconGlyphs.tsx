import type { ReactNode } from "react";

export type GlyphProps = {
  className?: string;
  /** Unique prefix for gradient ids (use `useId()` when multiple glyphs mount together). */
  paintId?: string;
};

function GlyphShell({ className, paintId = "sg0", children }: GlyphProps & { children: ReactNode }) {
  const b = `${paintId}-body`;
  const s = `${paintId}-shade`;
  const g = `${paintId}-gloss`;
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      <defs>
        <linearGradient id={b} x1="18%" y1="8%" x2="82%" y2="92%">
          <stop offset="0%" stopColor="#fff9e8" />
          <stop offset="42%" stopColor="#f4d06a" />
          <stop offset="100%" stopColor="#c9892a" />
        </linearGradient>
        <linearGradient id={s} x1="0%" y1="50%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7c3aed" stopOpacity="0" />
          <stop offset="100%" stopColor="#4c1d95" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id={g} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="55%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="24" cy="40" rx="14" ry="3.5" fill={`url(#${s})`} opacity="0.55" />
      {children}
    </svg>
  );
}

function body(paintId: string) {
  return `url(#${paintId}-body)`;
}
function gloss(paintId: string) {
  return `url(#${paintId}-gloss)`;
}

export function ServiceGlyphFlight({ className, paintId = "sg-flight" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.7"
        d="M4.5 24.2c0-2.3 2.2-4 5.2-4h16.2c3.4 0 6.6 1.3 9.2 3.6 1.1 1 1.1 2.6 0 3.6-2.6 2.3-5.8 3.6-9.2 3.6H9.7c-3 0-5.2-1.7-5.2-4Z"
      />
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.7"
        d="M8.2 20.6 6.2 11.4c-.2-.8.8-1.3 1.4-.7l6.2 9.1Z"
      />
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.7"
        d="M16.5 26.2 10.2 37.2c-.5.9.6 1.7 1.4 1.1L24.8 28.4Z"
      />
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.65"
        d="M8.4 27.4 5.2 32.2c-.4.6.3 1.2.9.8l5.2-3.4Z"
      />
      <circle cx="30.2" cy="23.4" r="1.15" fill="#fff" opacity="0.95" />
      <circle cx="26.4" cy="23.4" r="1.05" fill="#fff" opacity="0.9" />
      <circle cx="22.8" cy="23.4" r="1.05" fill="#fff" opacity="0.9" />
    </GlyphShell>
  );
}

export function ServiceGlyphBus({ className, paintId = "sg-bus" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.55"
        d="M9 17h30c1.5 0 2.5 1 2.5 2.5v12c0 1.5-1 2.5-2.5 2.5H9c-1.5 0-2.5-1-2.5-2.5v-12C6.5 18 7.5 17 9 17Z"
      />
      <path fill="#fff8e8" d="M12 14h24v4H12z" opacity="0.9" />
      <rect x="12" y="21" width="9" height="8" rx="1.5" fill="#fff" opacity="0.85" />
      <rect x="27" y="21" width="9" height="8" rx="1.5" fill="#fff" opacity="0.85" />
      <circle cx="15" cy="35" r="3.2" fill="#6b3fa0" />
      <circle cx="33" cy="35" r="3.2" fill="#6b3fa0" />
      <circle cx="15" cy="35" r="1.6" fill="#f4d06a" />
      <circle cx="33" cy="35" r="1.6" fill="#f4d06a" />
      <path fill={gloss(paintId)} d="M10 18h28v5H10z" opacity="0.3" />
    </GlyphShell>
  );
}

export function ServiceGlyphHotel({ className, paintId = "sg-hotel" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path
        fill={body(paintId)}
        fillRule="evenodd"
        stroke="#a86b14"
        strokeWidth="0.55"
        d="M10 38V16h28v22H10Zm4-4h6v-6h-6v6Zm8 0h6v-6h-6v6Zm8 0h6v-6h-6v6ZM14 24h6v-5h-6v5Zm8 0h6v-5h-6v5Zm8 0h6v-5h-6v5Z"
      />
      <path fill={gloss(paintId)} d="M10 20h28v6H10z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphMobile({ className, paintId = "sg-mobile" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <rect x="15" y="7" width="18" height="34" rx="4" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" />
      <rect x="18" y="11" width="12" height="22" rx="1.5" fill="#fff" opacity="0.88" />
      <circle cx="24" cy="37" r="2.2" fill="#6b3fa0" opacity="0.65" />
      <path fill={gloss(paintId)} d="M16 8h16v6H16z" opacity="0.35" />
    </GlyphShell>
  );
}

export function ServiceGlyphGas({ className, paintId = "sg-gas" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <ellipse cx="24" cy="34" rx="14" ry="4" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.5" />
      <circle cx="17" cy="34" r="2.5" fill="#6b3fa0" opacity="0.45" />
      <circle cx="31" cy="34" r="2.5" fill="#6b3fa0" opacity="0.45" />
      <path fill="#f4d06a" d="M17 22c0-4 1.5-7 3.5-9.5 0 3 1.5 5 3 5s3-2 3-5c2 2.5 3.5 5.5 3.5 9.5-2.5 2-8.5 2-13 0Z" />
      <path fill="#fff" d="M22 20c0-2 1-3.5 2-4.5 0 1.5.8 2.5 1.6 2.5s1.6-1 1.6-2.5c1 1 2 2.5 2 4.5-1.6 1-4 1-5.2 0Z" opacity="0.55" />
      <rect x="23" y="28" width="2" height="6" rx="1" fill="#a86b14" opacity="0.7" />
    </GlyphShell>
  );
}

export function ServiceGlyphLpg({ className, paintId = "sg-lpg" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <rect x="17" y="12" width="14" height="26" rx="7" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" />
      <rect x="20" y="8" width="8" height="5" rx="1.5" fill="#6b3fa0" opacity="0.65" />
      <path fill="#f4d06a" d="M20 20h8v2h-8zm0 4h8v2h-8z" opacity="0.85" />
      <ellipse cx="24" cy="38" rx="10" ry="2" fill="#4c1d95" opacity="0.25" />
      <path fill={gloss(paintId)} d="M18 14h12v8H18z" opacity="0.3" />
    </GlyphShell>
  );
}

export function ServiceGlyphBroadband({ className, paintId = "sg-broadband" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <rect x="10" y="22" width="28" height="12" rx="2" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" />
      <circle cx="17" cy="28" r="1.5" fill="#6b3fa0" />
      <circle cx="22" cy="28" r="1.5" fill="#25d366" opacity="0.9" />
      <path
        stroke="#f4d06a"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        d="M24 20c3 0 5 2 5 5M24 16c5.5 0 9 3.5 9 9M24 12c8 0 13 5 13 13"
        opacity="0.9"
      />
      <path fill={gloss(paintId)} d="M11 23h26v4H11z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphCableTv({ className, paintId = "sg-cabletv" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <rect x="9" y="14" width="30" height="20" rx="3" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" />
      <rect x="12" y="17" width="24" height="14" rx="2" fill="#2d1a4a" opacity="0.75" />
      <path fill="#f4d06a" d="M15 23h8v1.5h-8zm0 3h12v1.5H15z" opacity="0.85" />
      <path stroke="#6b3fa0" strokeWidth="1.5" d="M28 10v4M32 11l-2 3M24 11l2 3" fill="none" />
      <rect x="20" y="36" width="8" height="3" rx="1" fill={body(paintId)} />
      <path fill={gloss(paintId)} d="M10 15h28v5H10z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphLandline({ className, paintId = "sg-landline" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path
        fill="#fff8e8"
        stroke="#a86b14"
        strokeWidth="0.8"
        d="M6.5 15.2c0-3.2 2.6-5.6 5.6-5.6h2.2c1.6 0 2.8 1.3 2.8 2.8v3.4c0 1-.8 1.8-1.8 1.8h-1.6c-1.6 0-2.6 1.2-2.6 2.6v1.2h26.2v-1.2c0-1.4-1-2.6-2.6-2.6h-1.6c-1 0-1.8-.8-1.8-1.8v-3.4c0-1.5 1.2-2.8 2.8-2.8h2.2c3 0 5.6 2.4 5.6 5.6v3.4c0 3-2.4 5.2-5.2 5.2h-2.4c-1.2 0-2.2-1-2.2-2.2v-1.6H15.9v1.6c0 1.2-1 2.2-2.2 2.2H11.7c-2.8 0-5.2-2.2-5.2-5.2v-3.4Z"
      />
      <rect x="9" y="24.5" width="30" height="15" rx="3.2" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.7" />
      <circle cx="16" cy="29.2" r="1.5" fill="#6b3fa0" />
      <circle cx="21.2" cy="29.2" r="1.5" fill="#6b3fa0" />
      <circle cx="26.4" cy="29.2" r="1.5" fill="#6b3fa0" />
      <circle cx="16" cy="34.6" r="1.5" fill="#6b3fa0" />
      <circle cx="21.2" cy="34.6" r="1.5" fill="#6b3fa0" />
      <circle cx="26.4" cy="34.6" r="1.5" fill="#6b3fa0" />
      <rect x="30.2" y="28" width="5.6" height="7.4" rx="1.2" fill="#fff" opacity="0.8" />
      <path stroke="#fff8e8" strokeWidth="1.8" fill="none" strokeLinecap="round" d="M37.5 22.5c3.2 1.8 4.4 5.2 3.2 8.6" />
    </GlyphShell>
  );
}

export function ServiceGlyphMobilePostpaid({ className, paintId = "sg-mpost" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <rect x="16" y="9" width="16" height="30" rx="3" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" />
      <rect x="19" y="13" width="10" height="16" rx="1" fill="#fff" opacity="0.88" />
      <path fill="#6b3fa0" d="M21 16h6v1.5h-6zm0 2.5h6v1.5h-6zm0 2.5h4v1.5h-4z" opacity="0.7" />
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.4"
        d="M28 24h9v14H28z"
        opacity="0.95"
      />
      <path fill="#fff" d="M30 27h5v1.5h-5zm0 2.5h5v1.5h-5z" opacity="0.8" />
      <path fill={gloss(paintId)} d="M17 10h14v5H17z" opacity="0.3" />
    </GlyphShell>
  );
}

export function ServiceGlyphDth({ className, paintId = "sg-dth" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <ellipse cx="22" cy="20" rx="13" ry="10" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" transform="rotate(-28 22 20)" />
      <ellipse cx="22" cy="20" rx="7" ry="5" fill="#fff8e8" opacity="0.55" transform="rotate(-28 22 20)" />
      <path stroke="#6b3fa0" strokeWidth="2.2" strokeLinecap="round" d="M27 27.5 33 36" />
      <rect x="29" y="35" width="10" height="3.2" rx="1.4" fill="#6b3fa0" />
      <path fill={gloss(paintId)} d="M12 12h16v6H12z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphElectricity({ className, paintId = "sg-electricity" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.55"
        d="M27 5 13 27h10l-1.5 16 17-26H29l-2-12Z"
      />
      <path fill={gloss(paintId)} d="M18 12h12v10H18z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphWater({ className, paintId = "sg-water" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.55"
        d="M24 7c-6.5 11-12.5 15.5-12.5 24a12.5 12.5 0 0 0 25 0C36.5 22.5 30.5 18 24 7Z"
      />
      <path
        fill="#fff"
        d="M20 28c1.8 2.8 4.5 3.4 7 2s3.8-4.8 2-7.2c-1.2-1.6-3-1.5-4.5.4S21.5 26 20 28Z"
        opacity="0.5"
      />
    </GlyphShell>
  );
}

export function ServiceGlyphFastag({ className, paintId = "sg-fastag" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.55"
        d="M8 16h22l10 8-10 8H8c-1.4 0-2.5-1.1-2.5-2.5v-11C5.5 17.1 6.6 16 8 16Z"
      />
      <circle cx="13" cy="24" r="2.4" fill="#fff" opacity="0.95" />
      <path fill="#6b3fa0" d="M18 20.5h10v2.2H18zm0 4.2h8v2.2h-8z" opacity="0.7" />
      <path fill={gloss(paintId)} d="M8 17h18v4H8z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphUtilityBill({ className, paintId = "sg-utility" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.55"
        d="M11 7h26v27l-3.2 2.6-3.3-2.6-3.3 2.6-3.2-2.6-3.3 2.6-3.2-2.6-3.3 2.6L11 34V7Z"
      />
      <path fill="#fff" d="M16 14h16v2.2H16zm0 5h16v2.2H16zm0 5h11v2.2H16z" opacity="0.9" />
      <path fill="#6b3fa0" d="M16 29h8v2H16z" opacity="0.55" />
      <path fill={gloss(paintId)} d="M13 9h22v5H13z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphHome({ className, paintId = "sg-home" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" d="M8 22 24 9l16 13v16H8V22Z" />
      <rect x="20" y="26" width="8" height="12" rx="1" fill="#fff" opacity="0.88" />
      <path fill={gloss(paintId)} d="M12 22h24v6H12z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphBookings({ className, paintId = "sg-bookings" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <rect x="12" y="8" width="24" height="32" rx="3" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" />
      <path fill="#fff" d="M17 16h14v2.2H17zm0 6h14v2.2H17zm0 6h9v2.2H17z" opacity="0.8" />
      <path fill={gloss(paintId)} d="M13 9h22v7H13z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphLoan({ className, paintId = "sg-loan" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <rect x="10" y="12" width="28" height="22" rx="3" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" />
      <path fill="#6b3fa0" d="M16 23h16v2.4H16z" opacity="0.55" />
      <circle cx="24" cy="18" r="3.2" fill="#fff" opacity="0.9" />
      <path fill={gloss(paintId)} d="M11 13h26v6H11z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphInsurance({ className, paintId = "sg-insurance" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path
        fill={body(paintId)}
        stroke="#a86b14"
        strokeWidth="0.55"
        d="M24 8 12 13v10c0 8 5.2 13.4 12 16 6.8-2.6 12-8 12-16V13L24 8Z"
      />
      <path fill="#fff" d="M18 22.5 22 26.5 30.5 17.5l1.6 1.6L22 29.6l-5.6-5.5 1.6-1.6Z" opacity="0.9" />
    </GlyphShell>
  );
}

export function ServiceGlyphCreditCard({ className, paintId = "sg-card" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <rect x="7" y="14" width="34" height="22" rx="3.5" fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" />
      <rect x="7" y="19" width="34" height="5" fill="#6b3fa0" opacity="0.45" />
      <rect x="12" y="27" width="12" height="3" rx="1" fill="#fff" opacity="0.85" />
      <path fill={gloss(paintId)} d="M8 15h32v5H8z" opacity="0.28" />
    </GlyphShell>
  );
}

export function ServiceGlyphEducation({ className, paintId = "sg-edu" }: GlyphProps) {
  return (
    <GlyphShell className={className} paintId={paintId}>
      <path fill={body(paintId)} stroke="#a86b14" strokeWidth="0.55" d="M8 18 24 11l16 7-16 7L8 18Z" />
      <path fill="#fff" d="M14 21.5v7.2c4.2 2.4 15.8 2.4 20 0v-7.2L24 26.2 14 21.5Z" opacity="0.82" />
      <path fill={gloss(paintId)} d="M12 18h24v3H12z" opacity="0.28" />
    </GlyphShell>
  );
}