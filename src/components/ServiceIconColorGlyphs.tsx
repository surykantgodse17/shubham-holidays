import type { ReactElement } from "react";
import type { ServiceIconId } from "../data/serviceShortcuts";

function ColorShell({ className, children }: { className?: string; children: ReactElement | ReactElement[] }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden focusable="false">
      {children}
    </svg>
  );
}

const GLYPHS: Record<ServiceIconId, (className?: string) => ReactElement> = {
  flight: (className) => (
    <ColorShell className={className}>
      <path fill="#e85d8a" d="M6 24.2c0-2.1 2.4-3.8 5.6-3.8h14.8c3.6 0 7.2 1.5 9.8 4 1 1 1 2.6 0 3.6-2.6 2.5-6.2 4-9.8 4H11.6C8.4 32 6 30.3 6 28.2Z" />
      <path fill="#d44878" d="M10 20.8 8.2 12.2c-.2-.7.7-1.2 1.2-.7L16 20.2Z" />
      <path fill="#c93d6c" d="M17.2 27.2 11.4 37c-.4.8.6 1.5 1.3 1L24.6 28.6Z" />
      <circle cx="29.4" cy="24" r="1.1" fill="#fff" />
      <circle cx="25.6" cy="24" r="1" fill="#fff" />
      <circle cx="22" cy="24" r="1" fill="#fff" />
    </ColorShell>
  ),
  hotel: (className) => (
    <ColorShell className={className}>
      <rect x="12" y="10" width="24" height="28" rx="2" fill="#3d6fd8" />
      <rect x="16" y="14" width="5" height="5" rx="0.8" fill="#dce8ff" />
      <rect x="27" y="14" width="5" height="5" rx="0.8" fill="#dce8ff" />
      <rect x="16" y="22" width="5" height="5" rx="0.8" fill="#dce8ff" />
      <rect x="27" y="22" width="5" height="5" rx="0.8" fill="#dce8ff" />
      <rect x="20.5" y="30" width="7" height="8" rx="1" fill="#f4c14d" />
    </ColorShell>
  ),
  bus: (className) => (
    <ColorShell className={className}>
      <rect x="10" y="12" width="28" height="24" rx="5" fill="#2f6fe0" />
      <rect x="14" y="16" width="20" height="9" rx="2" fill="#d7ecff" />
      <rect x="14" y="28" width="7" height="3.2" rx="1" fill="#f4c14d" />
      <rect x="27" y="28" width="7" height="3.2" rx="1" fill="#f4c14d" />
      <circle cx="16.5" cy="37" r="2.6" fill="#1d2a44" />
      <circle cx="31.5" cy="37" r="2.6" fill="#1d2a44" />
    </ColorShell>
  ),
  "mobile-recharge": (className) => (
    <ColorShell className={className}>
      <rect x="15" y="7" width="18" height="34" rx="3.5" fill="#5b4ad6" />
      <rect x="17.4" y="11" width="13.2" height="22" rx="1.2" fill="#eef2ff" />
      <rect x="20" y="15" width="8" height="6" rx="1" fill="#f0b429" />
      <circle cx="24" cy="36.2" r="1.5" fill="#d9d4ff" />
    </ColorShell>
  ),
  dth: (className) => (
    <ColorShell className={className}>
      <ellipse cx="22" cy="15" rx="11" ry="6" fill="#8b97ab" />
      <ellipse cx="22" cy="15" rx="6" ry="3.2" fill="#d5deea" />
      <path fill="#5d6b84" d="M21 19h2.2v7H21z" />
      <rect x="11" y="26" width="26" height="12" rx="2.2" fill="#3d4d68" />
      <circle cx="17" cy="32" r="1.7" fill="#7ddea0" />
      <rect x="21" y="30.5" width="12" height="3" rx="1" fill="#d5deea" />
    </ColorShell>
  ),
  fastag: (className) => (
    <ColorShell className={className}>
      <rect x="8" y="16" width="22" height="16" rx="2" fill="#f4c14d" />
      <path fill="#e85d4c" d="M30 18h8l2 6-2 6h-8z" />
      <rect x="12" y="20" width="12" height="2.2" rx="1" fill="#fff6d8" />
      <rect x="12" y="25" width="8" height="2.2" rx="1" fill="#fff6d8" />
    </ColorShell>
  ),
  "utility-bill": (className) => (
    <ColorShell className={className}>
      <path fill="#3d7fe0" d="M13 7h15l7 7v27H13z" />
      <path fill="#d7e6ff" d="M28 7v7h7z" />
      <path fill="#fff" d="M18 20h12v2.2H18zm0 5h12v2.2H18zm0 5h8v2.2h-8z" />
      <circle cx="31" cy="33" r="6" fill="#f4c14d" />
      <path fill="#8a5a10" d="M29.2 30.2h3.8v1.3h-2.2c.2.9.9 1.3 2.1 1.3v1.3c-2 0-3.4-1.1-3.6-2.6h-1v-1.3h1c.2-1.1 1.2-1.8 2.6-1.8.6 0 1.2.1 1.7.4l-.6 1.1c-.3-.2-.6-.2-1-.2-.6 0-1.1.2-1.3.5Z" />
    </ColorShell>
  ),
  broadband: (className) => (
    <ColorShell className={className}>
      <rect x="9" y="24" width="30" height="12" rx="3" fill="#3a465c" />
      <circle cx="15" cy="30" r="1.6" fill="#7ddea0" />
      <circle cx="20" cy="30" r="1.6" fill="#f4c14d" />
      <path stroke="#3a465c" strokeWidth="2" fill="none" d="M16 20c2.4-3 13.6-3 16 0" />
      <path stroke="#3a465c" strokeWidth="2" fill="none" d="M19 16.5c1.6-2 8.4-2 10 0" />
    </ColorShell>
  ),
  gas: (className) => (
    <ColorShell className={className}>
      <path fill="#f08a2a" d="M24 8c6 8 12 12 12 20a12 12 0 1 1-24 0c0-5 3-9 6-13 1 3 3 5 6 7 0-5 0-9 0-14Z" />
      <path fill="#ffd27a" d="M24 24c2.4 2.6 4 4.4 4 7a4 4 0 1 1-8 0c0-2 1.4-3.8 4-7Z" />
    </ColorShell>
  ),
  electricity: (className) => (
    <ColorShell className={className}>
      <path fill="#6b7280" d="M22.2 7h3.6v28h-3.6z" />
      <path fill="#6b7280" d="M14 12h20v2.6H14zm2 6h16v2.4H16z" />
      <path fill="#f0b429" d="M27.5 16 18 29h6.2l-1.8 11 11-15h-6.2z" />
    </ColorShell>
  ),
  "cable-tv": (className) => (
    <ColorShell className={className}>
      <rect x="8" y="14" width="32" height="22" rx="3" fill="#3d4d68" />
      <rect x="11" y="17" width="26" height="16" rx="1.5" fill="#8fd0ff" />
      <path fill="#3d4d68" d="M18 38h12v3H18z" />
      <path fill="#3d4d68" d="M16 12 24 8l8 4" />
    </ColorShell>
  ),
  landline: (className) => (
    <ColorShell className={className}>
      <path fill="#3d6fd8" d="M12 16c0-3 2.4-5 6-5h3.2c1.4 0 2.4 1.2 2.2 2.6l-.8 5.2c-.2 1.2-1.4 2-2.6 1.6l-2.2-.7c-1.6 3.4-1.4 7.2.6 10.2l2.2-.7c1.2-.4 2.4.4 2.6 1.6l.8 5.2c.2 1.4-.8 2.6-2.2 2.6H18c-3.6 0-6-2-6-5 0-6.2 0-11.4 0-17.6Z" />
      <rect x="24" y="20" width="14" height="16" rx="2" fill="#dce8ff" />
      <circle cx="28" cy="25" r="1.2" fill="#3d6fd8" />
      <circle cx="33" cy="25" r="1.2" fill="#3d6fd8" />
      <circle cx="28" cy="30" r="1.2" fill="#3d6fd8" />
      <circle cx="33" cy="30" r="1.2" fill="#3d6fd8" />
    </ColorShell>
  ),
  "mobile-postpaid": (className) => (
    <ColorShell className={className}>
      <rect x="10" y="8" width="16" height="30" rx="3" fill="#5b4ad6" />
      <rect x="12.2" y="12" width="11.6" height="18" rx="1" fill="#eef2ff" />
      <rect x="24" y="16" width="14" height="20" rx="2" fill="#f4f1ea" stroke="#c9b8a0" strokeWidth="1" />
      <path stroke="#c9b8a0" strokeWidth="1.2" d="M27 22h8M27 26h8M27 30h5" />
    </ColorShell>
  ),
  "lpg-gas": (className) => (
    <ColorShell className={className}>
      <rect x="15" y="14" width="18" height="24" rx="6" fill="#e85d4c" />
      <rect x="20" y="9" width="8" height="6" rx="1.5" fill="#8a93a3" />
      <rect x="18" y="20" width="12" height="8" rx="2" fill="#ffd0c8" />
    </ColorShell>
  ),
  water: (className) => (
    <ColorShell className={className}>
      <path fill="#8b97ab" d="M14 16h12v4h-4v4h8v-3h4v8h-4v-2h-8v7h-4v-7h-4z" />
      <path fill="#3aa0d8" d="M30 30c2.4 3 3.6 4.6 3.6 6.4A3.6 3.6 0 1 1 26.4 36c0-1.8 1.2-3.4 3.6-6Z" />
    </ColorShell>
  ),
  home: (className) => (
    <ColorShell className={className}>
      <path fill="#e07a3d" d="M8 22 24 9l16 13v17H8z" />
      <rect x="20" y="26" width="8" height="13" fill="#fff4e8" />
    </ColorShell>
  ),
  bookings: (className) => (
    <ColorShell className={className}>
      <rect x="12" y="8" width="24" height="32" rx="3" fill="#6b4ad6" />
      <rect x="16" y="14" width="16" height="2.4" rx="1" fill="#efe8ff" />
      <rect x="16" y="20" width="16" height="2.4" rx="1" fill="#efe8ff" />
      <rect x="16" y="26" width="11" height="2.4" rx="1" fill="#efe8ff" />
    </ColorShell>
  ),
  loan: (className) => (
    <ColorShell className={className}>
      <path fill="#d4a017" d="M16 18c0-4 3.4-7 8-7s8 3 8 7c3 2 5 5 5 9 0 6-5.4 11-13 11s-13-5-13-11c0-4 2-7 5-9Z" />
      <circle cx="24" cy="27" r="6" fill="#fff4cc" />
      <path fill="#b8860b" d="M22.4 24.2h3.4v1.4h-2c.2 1 1 1.5 2.2 1.5v1.4c-2.2 0-3.7-1.2-3.8-3H21v-1.3h1.2c.2-1.2 1.3-2 2.8-2 .7 0 1.3.1 1.8.4l-.7 1.2c-.3-.2-.7-.3-1.1-.3-.7 0-1.2.3-1.4.7Z" />
    </ColorShell>
  ),
  insurance: (className) => (
    <ColorShell className={className}>
      <path fill="#3d8fe0" d="M8 24c0-8.8 7.2-16 16-16s16 7.2 16 16H8Z" />
      <path fill="#2f6ad0" d="M23 24h2v12.5c0 2.2-1.4 3.5-3.2 3.5" />
      <path fill="none" stroke="#2f6ad0" strokeWidth="2" d="M22 36.2c0 2 1.4 3.2 3.2 3.2" />
    </ColorShell>
  ),
  "credit-card": (className) => (
    <ColorShell className={className}>
      <rect x="8" y="14" width="32" height="22" rx="3" fill="#3d6fd8" />
      <rect x="8" y="19" width="32" height="5" fill="#1f3f86" />
      <rect x="12" y="28" width="12" height="3" rx="1" fill="#dce8ff" />
    </ColorShell>
  ),
  education: (className) => (
    <ColorShell className={className}>
      <path fill="#3d4d68" d="M6 20 24 12l18 8-18 8z" />
      <path fill="#f4c14d" d="M14 24.5v7c0 2 4.4 4 10 4s10-2 10-4v-7l-10 4.4z" />
      <path stroke="#3d4d68" strokeWidth="1.6" d="M38 21v10" />
      <circle cx="38" cy="32.5" r="1.6" fill="#3d4d68" />
    </ColorShell>
  ),
};

export function ServiceIconColorGlyph({ id, className }: { id: ServiceIconId; className?: string }) {
  const render = GLYPHS[id];
  if (!render) return null;
  return render(className);
}
