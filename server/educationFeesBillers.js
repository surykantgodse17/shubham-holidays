import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { hideProviderBrand } from "./hideProviderBrand.js";

const catalogPath = fileURLToPath(new URL("./data/educationFeesBillers.json", import.meta.url));

let catalogCache = null;

function loadCatalog() {
  if (!catalogCache) {
    catalogCache = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  }
  return catalogCache;
}

function firstText(row, keys) {
  for (const key of keys) {
    const text = String(row?.[key] ?? "").trim().slice(0, 160);
    if (text) return text;
  }
  return "";
}

/**
 * Place line from real saved or Pay2All fields only.
 * Does not read the biller id and does not invent a state or city.
 */
export function educationFeesPlaceFromFields(row) {
  const direct = firstText(row, [
    "place",
    "coverage",
    "billerCoverage",
    "biller_coverage",
    "billercoverage",
  ]);
  if (direct) return direct;
  const country = firstText(row, ["country", "countryCode", "country_code", "billerCountry", "ind", "IND"]);
  const state = firstText(row, ["state", "stateCode", "state_code", "billerState", "biller_state"]);
  const city = firstText(row, ["city", "district", "billerCity", "biller_city"]);
  const joined = [country, state, city].filter(Boolean).join(" - ");
  if (joined) return joined;
  if (!row || typeof row !== "object") return "";
  for (const [key, value] of Object.entries(row)) {
    if (!/place|cover|city|state|country|district|region|location/i.test(key)) continue;
    const text = String(value ?? "").trim().slice(0, 160);
    if (text) return text;
  }
  return "";
}

const EDUCATION_SECRET_KEY = /token|secret|password|authorization|wallet|api[_-]?key/i;

/** Keep real scalar catalog fields from a Pay2All Education Fees row. */
export function keepEducationFeesCatalogFields(row) {
  const kept = {};
  if (!row || typeof row !== "object") return kept;
  for (const [key, value] of Object.entries(row)) {
    if (key === "billerId" || key === "biller_id" || key === "billerName" || key === "biller_name") continue;
    if (EDUCATION_SECRET_KEY.test(key)) continue;
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") continue;
    const text = String(value).trim().slice(0, 160);
    if (!text) continue;
    kept[key] = text;
  }
  const place = educationFeesPlaceFromFields({ ...row, ...kept });
  if (place) kept.place = place;
  return kept;
}

/** Education Fees list saved from the live Pay2All catalog. Customer reads use this file. */
export function isEducationFeesCategory(category) {
  const slug = String(category || "")
    .trim()
    .toLowerCase()
    .replace(/[_/]+/g, "-")
    .replace(/\s+/g, "-");
  return slug === "education-fees" || slug === "education-fee";
}

export function storedEducationFeesBillers() {
  const catalog = loadCatalog();
  const raw = Array.isArray(catalog?.billers) ? catalog.billers : [];
  const billers = raw
    .map((row) => {
      const billerId = String(row?.billerId || "").trim().slice(0, 80);
      const billerName = hideProviderBrand(String(row?.billerName || "").trim().slice(0, 160), "Biller");
      if (!billerId || !billerName) return null;
      const place = hideProviderBrand(educationFeesPlaceFromFields(row));
      return place ? { billerId, billerName, place } : { billerId, billerName };
    })
    .filter(Boolean);
  return {
    ok: billers.length > 0,
    statusId: billers.length > 0 ? 1 : 0,
    message: billers.length ? `${billers.length} biller(s).` : "Billers unavailable.",
    category: "education-fees",
    title: hideProviderBrand(String(catalog?.title || "Education Fees").slice(0, 120), "Education Fees"),
    billers,
    count: billers.length,
    stored: true,
  };
}

/** Saved school identity only. Does not call Pay2All and does not invent form fields. */
export function storedEducationFeesBillerDetails(billerId) {
  const id = String(billerId || "").trim();
  const hit = storedEducationFeesBillers().billers.find((row) => row.billerId === id);
  if (!hit) {
    return { ok: false, stored: true, error: "Biller details unavailable." };
  }
  return {
    ok: true,
    stored: true,
    billerId: hit.billerId,
    billerName: hit.billerName,
    params: [],
    fetchRequirement: "",
    paymentBy: "",
    walletAllowed: false,
  };
}

export function isStoredEducationFeesBiller(billerId) {
  const id = String(billerId || "").trim();
  if (!id) return false;
  return storedEducationFeesBillers().billers.some((row) => row.billerId === id);
}
