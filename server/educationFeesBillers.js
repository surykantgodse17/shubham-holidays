import fs from "node:fs";
import { fileURLToPath } from "node:url";

const catalogPath = fileURLToPath(new URL("./data/educationFeesBillers.json", import.meta.url));

let catalogCache = null;

function loadCatalog() {
  if (!catalogCache) {
    catalogCache = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  }
  return catalogCache;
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
      const billerName = String(row?.billerName || "").trim().slice(0, 160);
      if (!billerId || !billerName) return null;
      const place = String(row?.place || "").trim().slice(0, 160);
      return place ? { billerId, billerName, place } : { billerId, billerName };
    })
    .filter(Boolean);
  return {
    ok: billers.length > 0,
    statusId: billers.length > 0 ? 1 : 0,
    message: billers.length ? `${billers.length} biller(s).` : "Billers unavailable.",
    category: "education-fees",
    title: String(catalog?.title || "Education Fees").slice(0, 120),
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
