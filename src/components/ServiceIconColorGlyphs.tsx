import type { ReactElement } from "react";
import type { ServiceIconId } from "../data/serviceShortcuts";

function ColorShell({ className, children }: { className?: string; children: ReactElement | ReactElement[] }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden focusable="false">
      {children}
    </svg>
  );
}

const GLYPHS: Record<ServiceIconId, (className?: string) => ReactElement> = {
  flight: (className) => (
    <ColorShell className={className}>
      <path fill="#8d2f45" d="M32 6c2.2 0 3.6 2.4 3.6 6.2v10.2l16.8 8.2c1.4.7 1.6 2.4.4 3.3l-2.2 1.5-15-4.2v10.4l6.2 4.4c1 .7.8 2.2-.4 2.6l-3.2.8-6.2-3.4-6.2 3.4-3.2-.8c-1.2-.4-1.4-1.9-.4-2.6l6.2-4.4V31.2l-15 4.2-2.2-1.5c-1.2-.9-1-2.6.4-3.3l16.8-8.2V12.2C28.4 8.4 29.8 6 32 6Z" />
      <path fill="#6e2234" d="M32 8.4c1.2 0 2 1.6 2 4.2v8.2h-4v-8.2c0-2.6.8-4.2 2-4.2Z" />
      <circle cx="32" cy="24" r="1.3" fill="#f6d5dc" />
    </ColorShell>
  ),
  hotel: (className) => (
    <ColorShell className={className}>
      <path fill="#2f6fbf" d="M14 54V18l16-8 16 8v36H14Z" />
      <path fill="#1f4f8f" d="M30 10v44h16V18L30 10Z" />
      <rect x="19" y="22" width="6" height="6" rx="1" fill="#d7e8ff" />
      <rect x="19" y="32" width="6" height="6" rx="1" fill="#d7e8ff" />
      <rect x="35" y="22" width="6" height="6" rx="1" fill="#b9d4f5" />
      <rect x="35" y="32" width="6" height="6" rx="1" fill="#b9d4f5" />
      <rect x="26" y="42" width="8" height="12" rx="1" fill="#f0c14d" />
    </ColorShell>
  ),
  bus: (className) => (
    <ColorShell className={className}>
      <rect x="14" y="12" width="36" height="36" rx="8" fill="#1d3557" />
      <rect x="18" y="17" width="28" height="14" rx="3" fill="#d6e6f7" />
      <rect x="18" y="34" width="10" height="5" rx="1.5" fill="#f0c14d" />
      <rect x="36" y="34" width="10" height="5" rx="1.5" fill="#f0c14d" />
      <circle cx="22" cy="49" r="4" fill="#111827" />
      <circle cx="42" cy="49" r="4" fill="#111827" />
      <circle cx="22" cy="49" r="1.6" fill="#9ca3af" />
      <circle cx="42" cy="49" r="1.6" fill="#9ca3af" />
    </ColorShell>
  ),
  "mobile-recharge": (className) => (
    <ColorShell className={className}>
      <rect x="20" y="6" width="24" height="52" rx="5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.4" />
      <rect x="22.5" y="12" width="19" height="36" rx="1.5" fill="#e8eef8" />
      <rect x="22.5" y="12" width="19" height="7" fill="#3b6fd8" />
      <circle cx="32" cy="52" r="2" fill="#94a3b8" />
      <rect x="27" y="24" width="10" height="7" rx="1.2" fill="#f0b429" />
    </ColorShell>
  ),
  dth: (className) => (
    <ColorShell className={className}>
      <rect x="10" y="28" width="44" height="20" rx="3" fill="#6b7280" />
      <rect x="13" y="31" width="38" height="10" rx="1.5" fill="#4b5563" />
      <circle cx="18" cy="43.5" r="1.8" fill="#86efac" />
      <rect x="24" y="42" width="16" height="3" rx="1" fill="#d1d5db" />
      <path stroke="#6b7280" strokeWidth="2" d="M32 28V16" />
      <path stroke="#6b7280" strokeWidth="2" d="M26 18h12" />
      <circle cx="32" cy="14" r="2.2" fill="#9ca3af" />
    </ColorShell>
  ),
  fastag: (className) => (
    <ColorShell className={className}>
      <path fill="#f08a24" d="M12 18h28l12 14-12 14H12a4 4 0 0 1-4-4V22a4 4 0 0 1 4-4Z" />
      <circle cx="18" cy="32" r="3.2" fill="#fff4e5" />
      <rect x="24" y="26" width="16" height="3" rx="1" fill="#fff4e5" />
      <rect x="24" y="33" width="12" height="3" rx="1" fill="#fff4e5" />
    </ColorShell>
  ),
  "utility-bill": (className) => (
    <ColorShell className={className}>
      <path fill="#eff6ff" stroke="#1d4ed8" strokeWidth="2" d="M16 8h32v48l-5-3-5 3-6-3-6 3-5-3-5 3z" />
      <rect x="23" y="16" width="18" height="3" rx="1.2" fill="#2563eb" />
      <rect x="23" y="23" width="18" height="3" rx="1.2" fill="#60a5fa" />
      <rect x="23" y="30" width="12" height="3" rx="1.2" fill="#60a5fa" />
      <circle cx="40" cy="40" r="7" fill="#2563eb" />
      <path fill="#eff6ff" d="M37.4 36.6h5.4v1.5h-3.1c.3 1.1 1.3 1.6 2.8 1.6v1.5c-2.4 0-4.1-1.2-4.3-3.1h-1.2v-1.5h1.2c.2-1.4 1.4-2.2 3.1-2.2.8 0 1.5.2 2.1.5l-.7 1.3c-.4-.2-.8-.3-1.3-.3-.8 0-1.4.3-1.5.7Z" />
    </ColorShell>
  ),
  broadband: (className) => (
    <ColorShell className={className}>
      <path fill="none" stroke="#2563eb" strokeWidth="3.2" strokeLinecap="round" d="M14 28c10-12 26-12 36 0" />
      <path fill="none" stroke="#3b82f6" strokeWidth="3.2" strokeLinecap="round" d="M20 35c7-8 17-8 24 0" />
      <path fill="none" stroke="#60a5fa" strokeWidth="3.2" strokeLinecap="round" d="M26 42c3.4-3.6 8.6-3.6 12 0" />
      <circle cx="32" cy="50" r="3.4" fill="#1d4ed8" />
    </ColorShell>
  ),
  gas: (className) => (
    <ColorShell className={className}>
      <path fill="#f97316" d="M32 6c2 8 12 12 12 24a12 12 0 1 1-24 0c0-7 4-12 8-18 1.4 4 3.2 6.4 4 8 0-5.4 0-9.2 0-14Z" />
      <path fill="#fde68a" d="M32 28c3 3.4 5 5.8 5 9a5 5 0 1 1-10 0c0-3.2 2-5.6 5-9Z" />
    </ColorShell>
  ),
  electricity: (className) => (
    <ColorShell className={className}>
      <path fill="#fbbf24" d="M32 8c9.4 0 16 6.8 16 15.4 0 5.6-2.8 9.4-6.2 12.4-1.6 1.4-2.4 3-2.4 5.2h-14.8c0-2.2-.8-3.8-2.4-5.2C18.8 32.8 16 29 16 23.4 16 14.8 22.6 8 32 8Z" />
      <path fill="#f59e0b" d="M24.6 43h14.8v3.2H24.6zm1.6 5h11.6v3.4c0 1.6-1.4 2.6-3.2 2.6h-5.2c-1.8 0-3.2-1-3.2-2.6z" />
      <path fill="#fff7d6" d="M28 18.5c2.2-2 6.4-2 8.2.4-2.4-.4-5.2.2-6.6 2.2-1-1-.8-2-.8-2.6Z" />
      <path fill="#ea580c" d="M34.6 22 28 32.2h4.2L30.6 40l8.2-11.2h-4.4z" />
    </ColorShell>
  ),
  "cable-tv": (className) => (
    <ColorShell className={className}>
      <rect x="8" y="24" width="48" height="22" rx="3" fill="#111827" />
      <rect x="12" y="28" width="28" height="8" rx="1.2" fill="#1f2937" />
      <circle cx="48" cy="35" r="2.2" fill="#22c55e" />
      <rect x="12" y="39" width="18" height="3" rx="1" fill="#4b5563" />
      <path stroke="#111827" strokeWidth="2" d="M32 24V14" />
      <path stroke="#111827" strokeWidth="2" d="M24 16c2.4-3 13.6-3 16 0" />
    </ColorShell>
  ),
  landline: (className) => (
    <ColorShell className={className}>
      <path fill="#dc2626" d="M16 14c0-4 3.2-7 8-7h4.2c2 0 3.4 1.8 3 3.8l-1.2 7.4c-.3 1.8-2 3-3.8 2.4l-3-.9c-2.2 4.6-2 10 .8 14.2l3-.9c1.8-.6 3.5.6 3.8 2.4l1.2 7.4c.4 2-1 3.8-3 3.8H24c-4.8 0-8-3-8-7 0-8.6 0-16.8 0-25.6Z" />
      <path fill="#b91c1c" d="M24 16c2.4 0 4 1.6 4 3.4v4.2c0 1.2-1 2-2.2 1.7l-2.2-.6c-.4 2.4-.2 5 .8 7.2" />
      <rect x="34" y="26" width="18" height="24" rx="3" fill="#e5e7eb" stroke="#9ca3af" strokeWidth="1.2" />
      <rect x="37" y="30" width="12" height="8" rx="1" fill="#93c5fd" />
      <circle cx="39.5" cy="43" r="1.3" fill="#6b7280" />
      <circle cx="43.5" cy="43" r="1.3" fill="#6b7280" />
      <circle cx="47.5" cy="43" r="1.3" fill="#6b7280" />
    </ColorShell>
  ),
  "mobile-postpaid": (className) => (
    <ColorShell className={className}>
      <rect x="12" y="8" width="22" height="46" rx="4" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.3" />
      <rect x="14.5" y="14" width="17" height="30" rx="1.2" fill="#e8eef8" />
      <rect x="14.5" y="14" width="17" height="6" fill="#3b6fd8" />
      <rect x="32" y="20" width="20" height="28" rx="2" fill="#fff7ed" stroke="#d6b48a" strokeWidth="1.2" />
      <path stroke="#c4a484" strokeWidth="1.4" d="M36 28h12M36 33h12M36 38h8" />
    </ColorShell>
  ),
  "lpg-gas": (className) => (
    <ColorShell className={className}>
      <rect x="20" y="16" width="24" height="36" rx="8" fill="#dc2626" />
      <rect x="27" y="10" width="10" height="8" rx="2" fill="#6b7280" />
      <rect x="24" y="26" width="16" height="12" rx="2" fill="#fecaca" />
      <path fill="#f97316" d="M32 28c1.4 2 2.4 3.2 2.4 4.8a2.4 2.4 0 1 1-4.8 0c0-1.6 1-2.8 2.4-4.8Z" />
    </ColorShell>
  ),
  water: (className) => (
    <ColorShell className={className}>
      <path fill="#0ea5e9" d="M32 8c8.8 12.2 16 20.4 16 29.2A16 16 0 1 1 16 37.2C16 28.4 23.2 20.2 32 8Z" />
      <path fill="#7dd3fc" d="M26 34c1.6 4.6 1.2 8.4-1.2 11.2 3.8-.6 6.4-3.4 7-7.4-2.2.2-4.2-1.2-5.8-3.8Z" />
    </ColorShell>
  ),
  home: (className) => (
    <ColorShell className={className}>
      <path fill="#d97706" d="M8 30 32 10l24 20v24H8z" />
      <rect x="26" y="36" width="12" height="18" fill="#fff7ed" />
    </ColorShell>
  ),
  bookings: (className) => (
    <ColorShell className={className}>
      <rect x="16" y="8" width="32" height="48" rx="4" fill="#6d28d9" />
      <rect x="22" y="18" width="20" height="3.2" rx="1.2" fill="#ede9fe" />
      <rect x="22" y="26" width="20" height="3.2" rx="1.2" fill="#ede9fe" />
      <rect x="22" y="34" width="14" height="3.2" rx="1.2" fill="#ede9fe" />
    </ColorShell>
  ),
  loan: (className) => (
    <ColorShell className={className}>
      <path fill="#d4a017" d="M22 22c0-6 4.4-10 10-10s10 4 10 10c4 2.4 7 7 7 12.5C49 44 41.4 52 32 52s-17-8-17-17.5c0-5.5 3-10.1 7-12.5Z" />
      <path fill="#f6e7b0" d="M24 16c2-4 6-6 8-6s6 2 8 6c-2.2-1-5-1.6-8-1.6S26.2 15 24 16Z" />
      <circle cx="32" cy="36" r="8" fill="#fff7d6" />
      <path fill="#a16207" d="M28.6 31.4h7.2v2h-4.2c.4 1.6 1.8 2.4 3.8 2.4v2.2c-3.4 0-5.8-1.8-6-4.6h-1.8v-2h1.8c.3-2 2-3.2 4.4-3.2 1.1 0 2.1.2 3 .7l-1 1.8c-.6-.3-1.2-.4-1.8-.4-1.2 0-2 .5-2.2 1.1Z" />
    </ColorShell>
  ),
  insurance: (className) => (
    <ColorShell className={className}>
      <path fill="#2563eb" d="M8 30c0-12 10.8-22 24-22s24 10 24 22H8Z" />
      <path fill="#1d4ed8" d="M30.4 30h3.2v16c0 3-2 5-4.6 5" />
      <path fill="none" stroke="#1d4ed8" strokeWidth="2.4" strokeLinecap="round" d="M28.6 50.4c0 2.6 2 4.2 4.4 4.2" />
      <path fill="#93c5fd" d="M14 30c2.2-6 8-10 18-10" />
    </ColorShell>
  ),
  "credit-card": (className) => (
    <ColorShell className={className}>
      <rect x="10" y="16" width="40" height="26" rx="4" fill="#93c5fd" />
      <rect x="14" y="22" width="40" height="26" rx="4" fill="#2563eb" />
      <rect x="14" y="28" width="40" height="6" fill="#1e3a8a" />
      <rect x="19" y="38" width="12" height="4" rx="1" fill="#dbeafe" />
      <rect x="40" y="38" width="8" height="5" rx="1" fill="#f0c14d" />
    </ColorShell>
  ),
  education: (className) => (
    <ColorShell className={className}>
      <path fill="#1e3a5f" d="M6 26 32 14l26 12-26 12z" />
      <path fill="#f0c14d" d="M16 33v10c0 3.4 7 6.4 16 6.4s16-3 16-6.4V33l-16 7.2z" />
      <path stroke="#1e3a5f" strokeWidth="2" d="M52 28v14" />
      <circle cx="52" cy="44" r="2.2" fill="#1e3a5f" />
    </ColorShell>
  ),
};

export function ServiceIconColorGlyph({ id, className }: { id: ServiceIconId; className?: string }) {
  const render = GLYPHS[id];
  if (!render) return null;
  return render(className);
}
