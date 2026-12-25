/**
 * One-time Education Fees place save.
 * Reads Pay2All once, keeps real place fields, and updates the saved school list.
 * Customer routes do not call this script.
 *
 * Run later on the Mainnet 02 server, where the Pay2All token already exists:
 *   node scripts/save-education-fees-places.mjs
 *
 * Never prints the token.
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { pay2allBbpsBillers, pay2allConfigured } from "../server/pay2all.js";
import { educationFeesPlaceFromFields } from "../server/educationFeesBillers.js";

const catalogPath = fileURLToPath(new URL("../server/data/educationFeesBillers.json", import.meta.url));

if (!pay2allConfigured()) {
  console.error("PAY2ALL_API_TOKEN is not configured.");
  process.exit(1);
}

const live = await pay2allBbpsBillers({ category: "education-fees" });
if (!live?.ok || !Array.isArray(live.billers) || !live.billers.length) {
  console.error("Education Fees catalog read failed.");
  process.exit(1);
}

const fieldNames = new Set();
const byId = new Map();
for (const row of live.billers) {
  for (const key of Object.keys(row || {})) fieldNames.add(key);
  const id = String(row?.billerId || "").trim();
  if (id) byId.set(id, row);
}

const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
const billers = Array.isArray(catalog.billers) ? catalog.billers : [];
let savedPlaces = 0;
let missing = 0;

const next = billers.map((row) => {
  const id = String(row?.billerId || "").trim();
  const name = String(row?.billerName || "").trim();
  const hit = byId.get(id);
  if (!hit) {
    missing += 1;
    return { billerId: id, billerName: name };
  }
  const kept = {};
  for (const [key, value] of Object.entries(hit)) {
    if (key === "billerId" || key === "billerName" || key === "place") continue;
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") continue;
    const text = String(value).trim().slice(0, 160);
    if (text) kept[key] = text;
  }
  const place = educationFeesPlaceFromFields(hit);
  if (!place) return { billerId: id, billerName: name, ...kept };
  savedPlaces += 1;
  return { billerId: id, billerName: name, ...kept, place };
});

catalog.billers = next;
catalog.count = next.length;
catalog.placeAvailable = savedPlaces > 0;
catalog.placeSavedAt = new Date().toISOString();
catalog.placeSource = "One-time Pay2All Education Fees catalog read";
fs.writeFileSync(catalogPath, `${JSON.stringify(catalog)}\n`);

console.log(
  JSON.stringify(
    {
      ok: true,
      savedSchools: next.length,
      savedPlaces,
      missingFromRead: missing,
      keptFields: [...fieldNames].sort(),
    },
    null,
    2,
  ),
);
