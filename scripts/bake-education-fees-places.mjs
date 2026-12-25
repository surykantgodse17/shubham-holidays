/**
 * Bake saved Education Fees place lines into the stored school list.
 * Uses only the saved biller id and place. Does not call Pay2All and does not invent a city.
 *
 * Run:
 *   node scripts/bake-education-fees-places.mjs /path/to/education-fees-raw-places.json
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const sourcePath = process.argv[2];
if (!sourcePath) {
  console.error("Pass the saved places file path.");
  process.exit(1);
}

const catalogPath = fileURLToPath(new URL("../server/data/educationFeesBillers.json", import.meta.url));
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
const saved = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
const placeById = new Map();

for (const row of Array.isArray(saved?.billers) ? saved.billers : []) {
  const billerId = String(row?.billerId || "").trim();
  const place = String(row?.place || row?.coverage || "").trim().slice(0, 160);
  if (!billerId || !place) continue;
  placeById.set(billerId, place);
}

const billers = Array.isArray(catalog?.billers) ? catalog.billers : [];
let matched = 0;
let missing = 0;
const next = billers.map((row) => {
  const billerId = String(row?.billerId || "").trim().slice(0, 80);
  const billerName = String(row?.billerName || "").trim().slice(0, 160);
  const place = placeById.get(billerId) || "";
  if (place) matched += 1;
  else missing += 1;
  return place ? { billerId, billerName, place } : { billerId, billerName };
});

if (next.length !== 20000 || matched !== 20000 || missing !== 0) {
  console.error(JSON.stringify({ count: next.length, matched, missing }));
  process.exit(1);
}

const out = {
  category: "education-fees",
  title: String(catalog?.title || "Education Fees").slice(0, 120),
  source: "Saved Pay2All Education Fees catalog. Places baked from the one-time saved place read.",
  savedAt: catalog?.savedAt || "",
  placesSavedAt: new Date().toISOString(),
  count: next.length,
  billers: next,
};

fs.writeFileSync(catalogPath, `${JSON.stringify(out)}\n`);
console.log(JSON.stringify({ count: next.length, matched, missing }));
