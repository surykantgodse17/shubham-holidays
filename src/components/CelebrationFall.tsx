import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";

const COLORS = ["#ff6fa8", "#9b6dff", "#e0b422", "#ffffff"] as const;
const PLAY_MS = 10_000;

type Piece = {
  id: number;
  kind: "flower" | "confetti";
  color: (typeof COLORS)[number];
  left: string;
  size: string;
  delay: string;
  duration: string;
  sway: string;
  swayDuration: string;
  spinDuration: string;
};

function pieceCount() {
  if (typeof window === "undefined") return 28;
  return window.matchMedia("(max-width: 768px)").matches ? 22 : 34;
}

function buildPieces(count: number): Piece[] {
  return Array.from({ length: count }, (_, id) => {
    const kind = id % 3 === 0 ? "confetti" : "flower";
    const color = COLORS[id % COLORS.length];
    const left = `${(id * 37 + 11) % 96}%`;
    const sizePx = kind === "flower" ? 12 + (id % 5) * 2 : 7 + (id % 4);
    const delay = `${((id * 0.27) % 2.4).toFixed(2)}s`;
    const duration = `${(8.4 + (id % 5) * 0.45).toFixed(2)}s`;
    const sway = `${10 + (id % 6) * 3}px`;
    const swayDuration = `${(2.2 + (id % 4) * 0.35).toFixed(2)}s`;
    const spinDuration = `${(3.4 + (id % 5) * 0.4).toFixed(2)}s`;
    return {
      id,
      kind,
      color,
      left,
      size: `${sizePx}px`,
      delay,
      duration,
      sway,
      swayDuration,
      spinDuration,
    };
  });
}

function FlowerMark({ color }: { color: string }) {
  return (
    <svg className="celebration-flower" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="5.2" r="4.1" fill={color} />
      <circle cx="18.4" cy="9.6" r="4.1" fill={color} />
      <circle cx="16" cy="16.8" r="4.1" fill={color} />
      <circle cx="8" cy="16.8" r="4.1" fill={color} />
      <circle cx="5.6" cy="9.6" r="4.1" fill={color} />
      <circle cx="12" cy="12" r="2.5" fill={color === "#ffffff" ? "#f3e7c4" : "#fff6d8"} />
    </svg>
  );
}

function CelebrationBurst() {
  const [active, setActive] = useState(true);
  const pieces = useMemo(() => buildPieces(pieceCount()), []);

  useEffect(() => {
    const timer = window.setTimeout(() => setActive(false), PLAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  if (!active) return null;

  return (
    <div className="celebration-fall" aria-hidden="true">
      {pieces.map((piece) => {
        const style = {
          left: piece.left,
          width: piece.size,
          height: piece.kind === "confetti" ? `calc(${piece.size} * 1.35)` : piece.size,
          animationDelay: piece.delay,
          animationDuration: piece.duration,
          "--sway": piece.sway,
          "--sway-duration": piece.swayDuration,
          "--spin-duration": piece.spinDuration,
        } as CSSProperties;
        return (
          <span
            key={piece.id}
            className={`celebration-piece celebration-piece--${piece.kind}`}
            style={style}
          >
            <span className="celebration-sway">
              {piece.kind === "flower" ? (
                <FlowerMark color={piece.color} />
              ) : (
                <span className="celebration-confetti" style={{ background: piece.color }} />
              )}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** Light falling flowers and confetti. Restarts on each route change and stops after 10s. */
export function CelebrationFall() {
  const { pathname } = useLocation();
  return <CelebrationBurst key={pathname} />;
}
