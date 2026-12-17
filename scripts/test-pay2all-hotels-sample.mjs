/**
 * Holiday-package list → hotel search INR, with sample fallback.
 * Never calls the enquiry or book endpoint.
 */
import {
  customerHotelMessage,
  selectLiveHotelNightly,
} from "../server/pay2allHotels.js";
import { searchHotels } from "../server/travel.js";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const prev = {
  token: process.env.PAY2ALL_API_TOKEN,
  mode: process.env.PAY2ALL_MODE,
  hotelMode: process.env.PAY2ALL_HOTEL_MODE,
  base: process.env.PAY2ALL_BASE_URL,
};

function jsonResponse(status, body) {
  const text = JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return text;
    },
  };
}

const goa = {
  id: 14,
  slug: "goa-beach-3n4d",
  title: "Goa Beach 3N/4D",
  destination: "Goa",
  nights: 3,
  days: 4,
  price_from: 18900,
  currency: "INR",
  theme: "Beach",
  image: "https://cdn.pay2all.in/holidays/goa.jpg",
};

const bali = {
  id: 15,
  slug: "magical-bali-5n6d",
  title: "Magical Bali 5N/6D",
  destination: "Bali",
  nights: 5,
  days: 6,
  price_from: 41999,
  currency: "INR",
};

function envelope(rows) {
  return {
    status_id: 1,
    message: "Packages fetched successfully.",
    data: { rows, total: rows.length },
  };
}

try {
  delete process.env.PAY2ALL_API_TOKEN;
  process.env.PAY2ALL_HOTEL_MODE = "LIVE";

  const nightly = selectLiveHotelNightly([bali, goa], { city: "GOI", nights: 3 });
  assert(nightly?.nightlyInr === 6300, `goa nightly ${nightly?.nightlyInr}`);
  assert(nightly.priceFrom === 18900, "price_from");
  assert(selectLiveHotelNightly([bali], { city: "BOM", nights: 3 }) == null, "mumbai ignores bali");
  assert(
    selectLiveHotelNightly([{ ...goa, currency: "USD", price_from: 200 }], { city: "GOI", nights: 3 }) ==
      null,
    "non-inr skipped",
  );

  let calls = 0;
  const off = await searchHotels({
    city: "GOI",
    nights: 3,
    adults: 2,
    fetchImpl() {
      calls += 1;
      throw new Error("should not call live without a token");
    },
  });
  assert(calls === 0, "no token means no live call");
  assert(off.source === "sample", "sample source without token");
  const samplePalm = off.hotels.find((h) => h.id === "h1");
  assert(samplePalm?.pricePerNight === 8800, `sample palm ${samplePalm?.pricePerNight}`);
  assert(off.piRate === "1 Pi = $314159", "pi rate");
  assert(!/pay2all|tbo|api token/i.test(JSON.stringify(off)), "sample json is customer-safe");

  process.env.PAY2ALL_API_TOKEN = "test-token-not-real";
  const urls = [];
  const live = await searchHotels(
    {
      city: "GOI",
      nights: 3,
      adults: 2,
      fetchImpl(url, init) {
        urls.push(String(url));
        assert(String(init?.headers?.Authorization || "").startsWith("Bearer "), "bearer");
        assert(!String(url).includes("/enquiry"), "no enquiry");
        assert(!/\/book\b/i.test(String(url)), "no book");
        assert(String(url).includes("/holidays/packages"), "packages endpoint");
        assert(String(init?.headers?.["X-Mode"] || "") === "LIVE", "live mode");
        return jsonResponse(200, envelope([goa, bali]));
      },
    },
  );
  assert(urls.length === 1, `one list call, got ${urls.length}`);
  assert(live.source === "live", "live source");
  const livePalm = live.hotels.find((h) => h.id === "h1");
  assert(livePalm?.pricePerNight === 7300, `live palm ${livePalm?.pricePerNight}`);
  assert(livePalm?.name === "Palm Grove Resort", "same hotel, not a new product");
  const budget = live.hotels.find((h) => h.id === "h-goi-1");
  assert(budget?.pricePerNight === 2292, `scaled budget ${budget?.pricePerNight}`);
  assert(!/pay2all|test-token|enquiry|wallet/i.test(JSON.stringify(live)), "live json is customer-safe");
  assert(!String(livePalm?.image || "").includes("pay2all"), "sample image kept");
  assert(live.piRate === "1 Pi = $314159", "pi rate unchanged");
  assert(customerHotelMessage("Packages fetched successfully from Pay2All", "live").includes("Live hotel"), "message scrub");

  const failedUrls = [];
  const failed = await searchHotels({
    city: "GOI",
    nights: 3,
    fetchImpl(url) {
      failedUrls.push(String(url));
      return jsonResponse(200, {
        status_id: 2,
        message: "Missing API token. Pay2All subscription required",
      });
    },
  });
  assert(failed.source === "sample", "status_id 2 falls back to sample");
  assert(failed.hotels.find((h) => h.id === "h1")?.pricePerNight === 8800, "sample inr restored");
  assert(!/pay2all|token|subscription/i.test(JSON.stringify(failed)), "failure text hidden");
  assert(failedUrls.length === 1, "failed call does not retry into enquiry");

  const blocked = await searchHotels({
    city: "GOI",
    nights: 3,
    fetchImpl() {
      return jsonResponse(403, { message: "HOLIDAY subscription required" });
    },
  });
  assert(blocked.source === "sample", "403 falls back to sample");
  assert(blocked.hotels.length >= 4, "sample list still shown");

  const mumbai = await searchHotels({
    city: "BOM",
    nights: 3,
    fetchImpl(url) {
      const dest = String(url).includes("destination=");
      return jsonResponse(200, envelope(dest ? [bali] : [bali]));
    },
  });
  assert(mumbai.source === "sample", "unmatched city keeps sample hotels");
  assert(mumbai.hotels.find((h) => h.id === "h-bom-1")?.pricePerNight === 2600, "mumbai sample inr");

  delete process.env.PAY2ALL_API_TOKEN;
  const again = await searchHotels({ city: "GOI", nights: 3 });
  assert(again.hotels.find((h) => h.id === "h1")?.pricePerNight === 8800, "sample rows not mutated");

  console.log("ok: hotel live package rates and sample fallback");
} finally {
  if (prev.token == null) delete process.env.PAY2ALL_API_TOKEN;
  else process.env.PAY2ALL_API_TOKEN = prev.token;
  if (prev.mode == null) delete process.env.PAY2ALL_MODE;
  else process.env.PAY2ALL_MODE = prev.mode;
  if (prev.hotelMode == null) delete process.env.PAY2ALL_HOTEL_MODE;
  else process.env.PAY2ALL_HOTEL_MODE = prev.hotelMode;
  if (prev.base == null) delete process.env.PAY2ALL_BASE_URL;
  else process.env.PAY2ALL_BASE_URL = prev.base;
}
