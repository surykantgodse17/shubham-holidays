/**
 * Customer-scoped booking list for My Bookings.
 * Primary: Pi uid (+ emails/phones previously stored for that same Pi user).
 * Optional fallback: explicit email / mobile when not signed in.
 */

import { sql } from "./db.js";

function normalizeEmail(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .slice(0, 160);
}

function normalizeMobile(value) {
  return String(value || "")
    .replace(/\D/g, "")
    .slice(0, 15);
}

function looksLikeEmail(value) {
  const e = normalizeEmail(value);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !e.endsWith(".local");
}

function looksLikeMobile(value) {
  return /^[6-9]\d{9}$/.test(normalizeMobile(value));
}

/**
 * Collect emails / mobiles already linked to this Pi user, then stamp orphan rows
 * that share those contacts with the same pi_uid (fail-soft).
 */
async function expandAndBackfillForPiUid(piUid) {
  const emails = new Set();
  const mobiles = new Set();

  const bookContacts = await sql(
    `select distinct lower(trim(email)) as email,
            coalesce(nullif(meta->>'phone',''), nullif(meta->>'mobile','')) as phone
     from bookings
     where pi_uid = $1`,
    [piUid],
  );
  for (const row of bookContacts) {
    if (looksLikeEmail(row.email)) emails.add(normalizeEmail(row.email));
    if (looksLikeMobile(row.phone)) mobiles.add(normalizeMobile(row.phone));
  }

  const rechargeContacts = await sql(
    `select distinct lower(trim(customer_email)) as email, mobile
     from recharge_orders
     where pi_uid = $1`,
    [piUid],
  );
  for (const row of rechargeContacts) {
    if (looksLikeEmail(row.email)) emails.add(normalizeEmail(row.email));
    if (looksLikeMobile(row.mobile)) mobiles.add(normalizeMobile(row.mobile));
  }

  const emailList = [...emails];
  const mobileList = [...mobiles];

  // Backfill bookings missing pi_uid that share this user's email/phone.
  try {
    if (emailList.length) {
      await sql(
        `update bookings
         set pi_uid = $1
         where (pi_uid is null or pi_uid = '')
           and lower(trim(email)) = any($2::text[])`,
        [piUid, emailList],
      );
    }
    if (mobileList.length) {
      await sql(
        `update bookings
         set pi_uid = $1
         where (pi_uid is null or pi_uid = '')
           and (
             coalesce(meta->>'phone','') = any($2::text[])
             or coalesce(meta->>'mobile','') = any($2::text[])
           )`,
        [piUid, mobileList],
      );
    }
    if (emailList.length) {
      await sql(
        `update recharge_orders
         set pi_uid = $1
         where (pi_uid is null or pi_uid = '')
           and lower(trim(customer_email)) = any($2::text[])`,
        [piUid, emailList],
      );
    }
    if (mobileList.length) {
      await sql(
        `update recharge_orders
         set pi_uid = $1
         where (pi_uid is null or pi_uid = '')
           and mobile = any($2::text[])`,
        [piUid, mobileList],
      );
    }
  } catch {
    /* fail-soft: listing still works without backfill */
  }

  return { emails: emailList, mobiles: mobileList };
}

/**
 * @param {{ piUid?: string, email?: string, mobile?: string, limit?: number }} input
 */
export async function listMyBookings(input = {}) {
  const piUid = String(input.piUid || "").trim().slice(0, 120);
  let email = normalizeEmail(input.email);
  let mobile = normalizeMobile(input.mobile);
  let emailOk = looksLikeEmail(email);
  let mobileOk = looksLikeMobile(mobile);

  let linkedEmails = [];
  let linkedMobiles = [];
  if (piUid) {
    const linked = await expandAndBackfillForPiUid(piUid);
    linkedEmails = linked.emails;
    linkedMobiles = linked.mobiles;
  }

  if (!piUid && !emailOk && !mobileOk) {
    const err = new Error("Sign in with Pi to see your bookings.");
    err.status = 401;
    throw err;
  }

  const lim = Math.min(100, Math.max(1, Number(input.limit) || 50));

  const bookingClauses = [];
  const bookingParams = [];
  if (piUid) {
    bookingParams.push(piUid);
    bookingClauses.push(`pi_uid = $${bookingParams.length}`);
  }
  const allEmails = [...new Set([...(emailOk ? [email] : []), ...linkedEmails])];
  const allMobiles = [...new Set([...(mobileOk ? [mobile] : []), ...linkedMobiles])];
  if (allEmails.length) {
    bookingParams.push(allEmails);
    bookingClauses.push(`lower(trim(email)) = any($${bookingParams.length}::text[])`);
  }
  if (allMobiles.length) {
    bookingParams.push(allMobiles);
    bookingClauses.push(
      `(coalesce(meta->>'phone','') = any($${bookingParams.length}::text[]) OR coalesce(meta->>'mobile','') = any($${bookingParams.length}::text[]))`,
    );
  }
  bookingParams.push(lim);

  const bookingRows = await sql(
    `select booking_id, kind, product_id, title, subtitle, guest_name, email,
            amount_inr, amount_pi, guests, nights, payment_method, status, meta,
            created_at, ticket_filename, ticket_uploaded_at,
            (ticket_pdf is not null) as has_ticket
     from bookings
     where (${bookingClauses.join(" OR ")})
     order by created_at desc
     limit $${bookingParams.length}`,
    bookingParams,
  );

  const rechargeClauses = [];
  const rechargeParams = [];
  if (piUid) {
    rechargeParams.push(piUid);
    rechargeClauses.push(`pi_uid = $${rechargeParams.length}`);
  }
  if (allEmails.length) {
    rechargeParams.push(allEmails);
    rechargeClauses.push(`lower(trim(customer_email)) = any($${rechargeParams.length}::text[])`);
  }
  if (allMobiles.length) {
    rechargeParams.push(allMobiles);
    rechargeClauses.push(`mobile = any($${rechargeParams.length}::text[])`);
  }
  rechargeParams.push(lim);

  const rechargeRows = await sql(
    `select order_no, mobile, company, amount_inr, payment_method, status,
            transaction_id, customer_email, created_at, completed_at
     from recharge_orders
     where (${rechargeClauses.join(" OR ")})
     order by created_at desc
     limit $${rechargeParams.length}`,
    rechargeParams,
  );

  const items = [];

  for (const row of bookingRows) {
    let meta = row.meta;
    if (typeof meta === "string") {
      try {
        meta = JSON.parse(meta);
      } catch {
        meta = {};
      }
    }
    if (!meta || typeof meta !== "object") meta = {};
    const kind = String(row.kind || "listing");
    items.push({
      source: "booking",
      id: row.booking_id,
      bookingId: row.booking_id,
      kind,
      title: row.title || "",
      subtitle: row.subtitle || "",
      guestName: row.guest_name || "",
      email: row.email || "",
      amountInr: Number(row.amount_inr) || 0,
      amountPi: Number(row.amount_pi) || 0,
      paymentMethod: row.payment_method || "Pi",
      status: row.status || "confirmed",
      createdAt: row.created_at,
      hasTicket: Boolean(row.has_ticket),
      ticketFilename: row.ticket_filename || "",
      ticketUploadedAt: row.ticket_uploaded_at || null,
      phone: meta.phone || meta.mobile || "",
    });
  }

  for (const row of rechargeRows) {
    const status = String(row.status || "PENDING").toUpperCase();
    items.push({
      source: "recharge",
      id: `recharge-${row.order_no}`,
      bookingId: `Order No. ${row.order_no}`,
      orderNo: Number(row.order_no),
      kind: "recharge",
      title: `${row.company} prepaid recharge`,
      subtitle: `Mobile ${row.mobile}`,
      guestName: row.mobile || "",
      email: row.customer_email || "",
      mobile: row.mobile || "",
      amountInr: Number(row.amount_inr) || 0,
      amountPi: 0,
      paymentMethod: row.payment_method || "Pi",
      status,
      transactionId: row.transaction_id || "",
      createdAt: row.created_at,
      completedAt: row.completed_at || null,
      hasTicket: false,
    });
  }

  items.sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tb - ta;
  });

  return {
    bookings: items.slice(0, lim),
    matchedBy: {
      piUid: Boolean(piUid),
      email: Boolean(allEmails.length),
      mobile: Boolean(allMobiles.length),
      linkedEmails: linkedEmails.length,
      linkedMobiles: linkedMobiles.length,
    },
  };
}
