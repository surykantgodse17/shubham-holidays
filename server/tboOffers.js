/**
 * Persist TBO search offers for server-side checkout pricing.
 * Product ids: tbo-f-{id} / tbo-h-{id}
 */

import crypto from "node:crypto";
import { sql } from "./db.js";

const OFFER_TTL_MS = 25 * 60 * 1000;

export function isTboProductId(productId) {
  return /^tbo-[fh]-/i.test(String(productId || "").trim());
}

export function tboKindFromProductId(productId) {
  const id = String(productId || "").trim();
  if (id.startsWith("tbo-f-")) return "flight";
  if (id.startsWith("tbo-h-")) return "hotel";
  return "";
}

export function offerIdFromProductId(productId) {
  const id = String(productId || "").trim();
  const m = /^tbo-[fh]-(.+)$/i.exec(id);
  return m ? m[1] : "";
}

export function productIdForOffer(kind, offerId) {
  const k = String(kind || "").toLowerCase() === "hotel" ? "h" : "f";
  return `tbo-${k}-${offerId}`;
}

export async function purgeExpiredTboOffers() {
  try {
    await sql(`delete from tbo_offers where expires_at < now()`);
  } catch {
    /* fail-soft before migration */
  }
}

/**
 * @param {{ kind: string, title: string, subtitle?: string, amountInr: number, netInr: number, markupInr: number, guests?: number, nights?: number, payload: object }} input
 */
export async function saveTboOffer(input) {
  await purgeExpiredTboOffers();
  const id = crypto.randomBytes(16).toString("hex");
  const kind = String(input.kind || "").toLowerCase() === "hotel" ? "hotel" : "flight";
  const amountInr = Math.max(0, Math.round(Number(input.amountInr) || 0));
  const netInr = Math.max(0, Math.round(Number(input.netInr) || 0));
  const markupInr = Math.max(0, Math.round(Number(input.markupInr) || 0));
  if (!(amountInr > 0)) {
    const err = new Error("Invalid TBO offer amount.");
    err.status = 400;
    throw err;
  }
  const expiresAt = new Date(Date.now() + OFFER_TTL_MS);
  await sql(
    `insert into tbo_offers
      (id, kind, title, subtitle, amount_inr, net_inr, markup_inr, currency, guests, nights, payload, expires_at)
     values ($1,$2,$3,$4,$5,$6,$7,'INR',$8,$9,$10::jsonb,$11)`,
    [
      id,
      kind,
      String(input.title || "").slice(0, 200),
      String(input.subtitle || "").slice(0, 300),
      amountInr,
      netInr,
      markupInr,
      Math.min(6, Math.max(1, Number(input.guests) || 1)),
      Math.min(14, Math.max(1, Number(input.nights) || 1)),
      JSON.stringify(input.payload || {}),
      expiresAt.toISOString(),
    ],
  );
  return {
    id,
    productId: productIdForOffer(kind, id),
    kind,
    amountInr,
    netInr,
    markupInr,
    expiresAt: expiresAt.getTime(),
  };
}

export async function getTboOffer(productId) {
  const offerId = offerIdFromProductId(productId);
  if (!offerId) return null;
  try {
    const rows = await sql(`select * from tbo_offers where id = $1 limit 1`, [offerId]);
    const row = rows[0];
    if (!row) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) return null;
    let payload = row.payload;
    if (typeof payload === "string") {
      try {
        payload = JSON.parse(payload);
      } catch {
        payload = {};
      }
    }
    return {
      id: row.id,
      productId: productIdForOffer(row.kind, row.id),
      kind: row.kind,
      title: row.title,
      subtitle: row.subtitle,
      amountInr: Number(row.amount_inr) || 0,
      netInr: Number(row.net_inr) || 0,
      markupInr: Number(row.markup_inr) || 0,
      guests: Number(row.guests) || 1,
      nights: Number(row.nights) || 1,
      payload: payload && typeof payload === "object" ? payload : {},
      expiresAt: new Date(row.expires_at).getTime(),
    };
  } catch {
    return null;
  }
}
