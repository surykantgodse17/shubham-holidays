import type { Bus } from "../data/indiaBuses";

const TILES = [
  ["#0f3d32", "#d8f3e8"],
  ["#1d3557", "#d6e4ff"],
  ["#4a1942", "#f3d9ee"],
  ["#5c3317", "#f6e3d0"],
  ["#163e4a", "#cceef2"],
  ["#3b2d5a", "#e4d9ff"],
  ["#1f4d2a", "#d9f0c8"],
  ["#6b2d12", "#f7dcc8"],
  ["#12355b", "#c9e4ff"],
  ["#4c1d1d", "#f4d6d6"],
] as const;

const SKIP = new Set([
  "pvt",
  "ltd",
  "limited",
  "private",
  "travels",
  "travel",
  "holidays",
  "holiday",
  "bus",
  "and",
  "the",
  "of",
  "india",
]);

function hashHue(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 33 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function operatorInitials(name: string) {
  const words = String(name || "")
    .replace(/[().,]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !SKIP.has(w.toLowerCase()));
  const pick = (words.length ? words : String(name || "Bus").split(/\s+/)).slice(0, 2);
  const letters = pick.map((w) => w[0]).join("").toUpperCase();
  return (letters || "B").slice(0, 2);
}

export function busTypeCues(busType: string) {
  const t = String(busType || "");
  const cues: string[] = [];
  if (/non[-\s]?ac/i.test(t)) cues.push("Non-AC");
  else if (/\ba\/?c\b|air[\s-]?cond/i.test(t)) cues.push("AC");
  if (/sleeper/i.test(t)) cues.push("Sleeper");
  else if (/seater/i.test(t)) cues.push("Seater");
  if (/volvo/i.test(t)) cues.push("Volvo");
  else if (/multi[-\s]?axle/i.test(t)) cues.push("Multi-Axle");
  else if (/bharat\s*benz/i.test(t)) cues.push("Bharat Benz");
  return cues.slice(0, 2);
}

const STOCK_PHOTO =
  /unsplash\.com\/photo-(1557223562-6c77ef16210f|1570125909232-eb263c188f7e|1469854523086-cc02fe5d8800)/i;

export function isOperatorBusPhoto(url?: string) {
  const u = String(url || "").trim();
  if (!/^https:\/\//i.test(u)) return false;
  if (STOCK_PHOTO.test(u)) return false;
  return true;
}

type Props = {
  bus: Pick<Bus, "operator" | "busType" | "image">;
  className?: string;
};

export function BusOperatorMark({ bus, className = "" }: Props) {
  if (isOperatorBusPhoto(bus.image)) {
    return <img src={bus.image} alt="" className={className} loading="lazy" />;
  }
  const key = String(bus.operator || "Bus");
  const [bg, fg] = TILES[hashHue(key) % TILES.length];
  const initials = operatorInitials(key);
  const cues = busTypeCues(bus.busType);
  return (
    <div
      className={`bus-op-mark ${className}`.trim()}
      style={{ background: bg, color: fg }}
      aria-hidden="true"
    >
      <span className="bus-op-mark-initials">{initials}</span>
      {cues.length ? <span className="bus-op-mark-cues">{cues.join(" · ")}</span> : null}
    </div>
  );
}
