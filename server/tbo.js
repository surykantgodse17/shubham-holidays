/**
 * TBO / TekTravels client — flights + hotels.
 * Enabled only when TBO_* credentials are set. Server-side only.
 *
 * Env:
 *   TBO_CLIENT_ID, TBO_USERNAME, TBO_PASSWORD, TBO_END_USER_IP (required)
 *   TBO_ENV=test|live (optional)
 *   TBO_AUTH_URL, TBO_FLIGHT_BASE_URL, TBO_HOTEL_SEARCH_URL, TBO_HOTEL_PREBOOK_URL, TBO_HOTEL_BOOK_URL
 *   TBO_FLIGHT_MARKUP_INR, TBO_HOTEL_MARKUP_INR, TBO_MARKUP_PCT
 */

const DEFAULT_AUTH = "https://Sharedapi.tektravels.com/SharedData.svc/rest/Authenticate";
const DEFAULT_FLIGHT_BASE = "https://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest";
const DEFAULT_HOTEL_SEARCH = "https://api.tbotechnology.in/HotelAPI/Search";
const DEFAULT_HOTEL_PREBOOK = "https://api.tbotechnology.in/HotelAPI/PreBook";
const DEFAULT_HOTEL_BOOK = "https://HotelBE.tektravels.com/hotelservice.svc/rest/book/";
const DEFAULT_HOTEL_CODE_LIST = "https://api.tbotechnology.in/HotelAPI/TBOHotelCodeList";
const DEFAULT_CITY_LIST = "https://api.tbotechnology.in/HotelAPI/CityList";

const AIRLINES = {
  "6E": "IndiGo",
  AI: "Air India",
  UK: "Vistara",
  QP: "Akasa Air",
  SG: "SpiceJet",
  I5: "AirAsia India",
  EK: "Emirates",
  SQ: "Singapore Airlines",
  TG: "Thai Airways",
  BA: "British Airways",
  LH: "Lufthansa",
  AF: "Air France",
  QR: "Qatar Airways",
  EY: "Etihad",
  MH: "Malaysia Airlines",
  CX: "Cathay Pacific",
  JL: "Japan Airlines",
  AA: "American Airlines",
  UA: "United",
  DL: "Delta",
  QF: "Qantas",
  UL: "SriLankan",
  WY: "Oman Air",
  G8: "Go First",
};

/** Fallback India city → TBO city code (overridden by live CityList when available). */
const INDIA_CITY_CODES = {
  BOM: "115236",
  DEL: "130443",
  BLR: "111124",
  GOI: "112649",
  MAA: "112381",
  CCU: "112925",
  HYD: "113127",
  PNQ: "114671",
  JAI: "113203",
  AMD: "110609",
  COK: "112899",
  IXC: "111632",
};

let cachedToken = null;
let cachedTokenDay = "";
let cityCodeCache = { ...INDIA_CITY_CODES };
let hotelCodeCache = new Map();

function env(name, fallback = "") {
  return String(process.env[name] || fallback).trim();
}

export function tboConfigured() {
  return Boolean(
    env("TBO_CLIENT_ID") && env("TBO_USERNAME") && env("TBO_PASSWORD") && env("TBO_END_USER_IP"),
  );
}

export function tboFlightMarkupInr() {
  const n = Number(env("TBO_FLIGHT_MARKUP_INR", "0"));
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

export function tboHotelMarkupInr() {
  const n = Number(env("TBO_HOTEL_MARKUP_INR", "1000"));
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 1000;
}

export function tboMarkupPct() {
  const n = Number(env("TBO_MARKUP_PCT", "0"));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/** Apply flat + percent markup to net INR. */
export function applyTboMarkup(netInr, kind) {
  const net = Math.max(0, Math.round(Number(netInr) || 0));
  const flat = String(kind).toLowerCase() === "hotel" ? tboHotelMarkupInr() : tboFlightMarkupInr();
  const pct = tboMarkupPct();
  const markup = Math.round(flat + (net * pct) / 100);
  return { netInr: net, markupInr: markup, amountInr: net + markup };
}

function basicAuthHeader() {
  const user = env("TBO_USERNAME");
  const pass = env("TBO_PASSWORD");
  return `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`;
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

async function tboJson(url, { method = "POST", body, auth = "token" } = {}) {
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  if (auth === "basic" || auth === "both") {
    headers.Authorization = basicAuthHeader();
  }
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text.slice(0, 400) };
  }
  if (!res.ok) {
    const err = new Error(`TBO HTTP ${res.status}: ${text.slice(0, 240)}`);
    err.status = 502;
    err.tbo = data;
    throw err;
  }
  return data;
}

export async function tboAuthenticate() {
  const day = todayKey();
  if (cachedToken && cachedTokenDay === day) return cachedToken;

  const url = env("TBO_AUTH_URL", DEFAULT_AUTH);
  const data = await tboJson(url, {
    auth: "none",
    body: {
      ClientId: env("TBO_CLIENT_ID"),
      UserName: env("TBO_USERNAME"),
      Password: env("TBO_PASSWORD"),
      EndUserIp: env("TBO_END_USER_IP"),
    },
  });
  const token = data.TokenId || data.tokenId || data.Response?.TokenId;
  if (!token) {
    const msg = data.Error?.ErrorMessage || data.error || "TBO authenticate failed.";
    const err = new Error(String(msg));
    err.status = 502;
    throw err;
  }
  cachedToken = String(token);
  cachedTokenDay = day;
  return cachedToken;
}

function parseTime(isoOrTime) {
  const s = String(isoOrTime || "");
  const m = s.match(/T(\d{2}:\d{2})/) || s.match(/^(\d{2}:\d{2})/);
  return m ? m[1] : "--:--";
}

function durationBetween(dep, arr) {
  try {
    const a = new Date(dep).getTime();
    const b = new Date(arr).getTime();
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return "";
    const mins = Math.round((b - a) / 60000);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h ? `${h}h ${m}m` : `${m}m`;
  } catch {
    return "";
  }
}

function flightFareTotal(fare) {
  if (!fare || typeof fare !== "object") return 0;
  const published = Number(fare.PublishedFare ?? fare.OfferedFare ?? fare.TotalFare ?? 0);
  if (Number.isFinite(published) && published > 0) return Math.round(published);
  const parts = [fare.BaseFare, fare.Tax, fare.YQTax, fare.OtherCharges, fare.ServiceFee]
    .map((n) => Number(n) || 0)
    .reduce((a, b) => a + b, 0);
  return Math.round(parts);
}

/**
 * Search one-way flights via TBO Air Search.
 * @returns {{ results: object[], traceId: string }}
 */
export async function tboSearchFlights({ from, to, date, adults }) {
  const token = await tboAuthenticate();
  const base = env("TBO_FLIGHT_BASE_URL", DEFAULT_FLIGHT_BASE).replace(/\/$/, "");
  const depart = `${String(date).slice(0, 10)}T00:00:00`;
  const body = {
    EndUserIp: env("TBO_END_USER_IP"),
    TokenId: token,
    AdultCount: Math.min(6, Math.max(1, Number(adults) || 1)),
    ChildCount: 0,
    InfantCount: 0,
    DirectFlight: false,
    OneStopFlight: false,
    JourneyType: 1,
    PreferredAirlines: null,
    Segments: [
      {
        Origin: String(from).toUpperCase(),
        Destination: String(to).toUpperCase(),
        FlightCabinClass: 2,
        PreferredDepartureTime: depart,
        PreferredArrivalTime: depart,
      },
    ],
    Sources: null,
  };
  const data = await tboJson(`${base}/Search`, { body, auth: "none" });
  const response = data.Response || data;
  const errCode = Number(response.Error?.ErrorCode ?? data.Error?.ErrorCode ?? 0);
  if (errCode && errCode !== 0) {
    const err = new Error(response.Error?.ErrorMessage || "TBO flight search failed.");
    err.status = 502;
    throw err;
  }
  const results = response.Results?.[0] || response.Results || [];
  const list = Array.isArray(results) ? results : [];
  return {
    traceId: String(response.TraceId || data.TraceId || ""),
    results: list,
  };
}

export function mapTboFlightResult(result, index, { from, to, adults, traceId }) {
  const segments = result.Segments?.[0] || result.Segments || [];
  const segs = Array.isArray(segments[0]) ? segments[0] : Array.isArray(segments) ? segments : [];
  const first = segs[0] || {};
  const last = segs[segs.length - 1] || first;
  const carrier = first.Airline?.AirlineCode || first.AirlineCode || "XX";
  const number = first.Airline?.FlightNumber || first.FlightNumber || String(index + 1);
  const airlineName =
    first.Airline?.AirlineName || AIRLINES[carrier] || carrier;
  const depAt = first.Origin?.DepTime || first.DepTime || "";
  const arrAt = last.Destination?.ArrTime || last.ArrTime || "";
  const net = flightFareTotal(result.Fare);
  const priced = applyTboMarkup(net, "flight");
  const resultIndex = String(result.ResultIndex || index);
  return {
    ui: {
      airline: airlineName,
      flightNo: `${carrier} ${number}`.trim(),
      from: first.Origin?.Airport?.AirportCode || from,
      to: last.Destination?.Airport?.AirportCode || to,
      depart: parseTime(depAt),
      arrive: parseTime(arrAt),
      duration: result.Duration || durationBetween(depAt, arrAt) || "",
      stops: Math.max(0, segs.length - 1),
      price: priced.amountInr,
      cabin: "Economy",
      baggage: {
        cabin: "7 kg cabin bag",
        checked: first.Baggage || "Check airline policy",
      },
      segments: segs.map((seg) => ({
        from: seg.Origin?.Airport?.AirportCode || "",
        to: seg.Destination?.Airport?.AirportCode || "",
        depart: parseTime(seg.Origin?.DepTime || seg.DepTime),
        arrive: parseTime(seg.Destination?.ArrTime || seg.ArrTime),
        flightNo: `${seg.Airline?.AirlineCode || carrier} ${seg.Airline?.FlightNumber || ""}`.trim(),
        duration: durationBetween(seg.Origin?.DepTime, seg.Destination?.ArrTime),
      })),
    },
    netInr: priced.netInr,
    markupInr: priced.markupInr,
    amountInr: priced.amountInr,
    payload: {
      provider: "tbo",
      kind: "flight",
      traceId,
      resultIndex,
      isLcc: Boolean(result.IsLCC),
      adults: Math.min(6, Math.max(1, Number(adults) || 1)),
      from,
      to,
      fare: result.Fare || {},
    },
  };
}

export async function tboFareQuote({ traceId, resultIndex }) {
  const token = await tboAuthenticate();
  const base = env("TBO_FLIGHT_BASE_URL", DEFAULT_FLIGHT_BASE).replace(/\/$/, "");
  const data = await tboJson(`${base}/FareQuote`, {
    auth: "none",
    body: {
      EndUserIp: env("TBO_END_USER_IP"),
      TokenId: token,
      TraceId: traceId,
      ResultIndex: resultIndex,
    },
  });
  const response = data.Response || data;
  const errCode = Number(response.Error?.ErrorCode ?? 0);
  if (errCode && errCode !== 0) {
    const err = new Error(response.Error?.ErrorMessage || "TBO fare quote failed.");
    err.status = 502;
    throw err;
  }
  const results = response.Results || {};
  const net = flightFareTotal(results.Fare || response.Fare);
  return {
    traceId: String(response.TraceId || traceId),
    resultIndex: String(results.ResultIndex || resultIndex),
    isPriceChanged: Boolean(response.IsPriceChanged),
    isLcc: Boolean(results.IsLCC),
    netInr: net,
    priced: applyTboMarkup(net, "flight"),
    raw: results,
  };
}

function splitName(full) {
  const parts = String(full || "Guest")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const first = parts[0] || "Guest";
  const last = parts.length > 1 ? parts.slice(1).join(" ") : first;
  return { first: first.slice(0, 50), last: last.slice(0, 50) };
}

/**
 * Book + ticket a flight after Pi payment (LCC Ticket; non-LCC Book then Ticket).
 */
export async function tboBookFlight({
  traceId,
  resultIndex,
  isLcc,
  guestName,
  email,
  phone,
  gender,
  adults,
}) {
  const token = await tboAuthenticate();
  const base = env("TBO_FLIGHT_BASE_URL", DEFAULT_FLIGHT_BASE).replace(/\/$/, "");
  const quote = await tboFareQuote({ traceId, resultIndex });
  const { first, last } = splitName(guestName);
  const title = String(gender || "").toLowerCase() === "female" ? "Ms" : "Mr";
  const paxCount = Math.min(6, Math.max(1, Number(adults) || 1));
  const passengers = Array.from({ length: paxCount }, (_, i) => ({
    Title: title,
    FirstName: first,
    LastName: last,
    PaxType: 1,
    DateOfBirth: null,
    Gender: String(gender || "").toLowerCase() === "female" ? 2 : 1,
    PassportNo: null,
    PassportExpiry: null,
    AddressLine1: "India",
    City: "Mumbai",
    CountryCode: "IN",
    CountryName: "India",
    ContactNo: String(phone || "9999999999").replace(/\D/g, "").slice(0, 15) || "9999999999",
    Email: String(email || "guest@example.com").slice(0, 100),
    IsLeadPax: i === 0,
    FFAirlineCode: null,
    FFNumber: null,
    GSTCompanyAddress: "",
    GSTCompanyContactNumber: "",
    GSTCompanyName: "",
    GSTNumber: "",
    GSTCompanyEmail: "",
  }));

  const common = {
    EndUserIp: env("TBO_END_USER_IP"),
    TokenId: token,
    TraceId: quote.traceId,
    ResultIndex: quote.resultIndex,
    Passengers: passengers,
  };

  let bookData;
  if (isLcc || quote.isLcc) {
    bookData = await tboJson(`${base}/Ticket`, { auth: "none", body: common });
  } else {
    const booked = await tboJson(`${base}/Book`, { auth: "none", body: common });
    const bookResp = booked.Response || booked;
    const bookErr = Number(bookResp.Error?.ErrorCode ?? 0);
    if (bookErr && bookErr !== 0) {
      const err = new Error(bookResp.Error?.ErrorMessage || "TBO flight book failed.");
      err.status = 502;
      throw err;
    }
    const bookingId = bookResp.Response?.BookingId || bookResp.BookingId;
    const pnr = bookResp.Response?.PNR || bookResp.PNR;
    bookData = await tboJson(`${base}/Ticket`, {
      auth: "none",
      body: {
        EndUserIp: env("TBO_END_USER_IP"),
        TokenId: token,
        TraceId: quote.traceId,
        PNR: pnr,
        BookingId: bookingId,
      },
    });
  }

  const resp = bookData.Response || bookData;
  const errCode = Number(resp.Error?.ErrorCode ?? 0);
  if (errCode && errCode !== 0) {
    const err = new Error(resp.Error?.ErrorMessage || "TBO flight ticket failed.");
    err.status = 502;
    throw err;
  }
  const inner = resp.Response || resp;
  return {
    provider: "tbo",
    kind: "flight",
    pnr: String(inner.PNR || inner.pnr || ""),
    bookingId: String(inner.BookingId || inner.bookingId || ""),
    netInr: quote.netInr,
    priced: quote.priced,
    isPriceChanged: quote.isPriceChanged,
    rawStatus: inner.Status || resp.ResponseStatus,
  };
}

async function resolveCityCode(cityIata) {
  const code = String(cityIata || "").toUpperCase().slice(0, 3);
  if (cityCodeCache[code]) return cityCodeCache[code];
  try {
    const url = env("TBO_CITY_LIST_URL", DEFAULT_CITY_LIST);
    const data = await tboJson(url, {
      auth: "basic",
      body: { CountryCode: "IN" },
    });
    const cities = data.CityList || data.Cities || data.cityList || [];
    if (Array.isArray(cities)) {
      for (const c of cities) {
        const iata = String(c.CityCode || c.Iata || c.Code || "").toUpperCase();
        const tbo = String(c.Code || c.CityId || c.Id || "");
        if (iata.length === 3 && tbo) cityCodeCache[iata] = tbo;
      }
    }
  } catch {
    /* keep fallback map */
  }
  return cityCodeCache[code] || "";
}

async function hotelCodesForCity(cityId) {
  const key = String(cityId);
  const cached = hotelCodeCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.codes;
  const url = env("TBO_HOTEL_CODE_LIST_URL", DEFAULT_HOTEL_CODE_LIST);
  const data = await tboJson(url, {
    auth: "basic",
    body: { CityCode: key, IsDetailedResponse: false },
  });
  const list = data.HotelList || data.Hotels || data.hotelList || [];
  const codes = (Array.isArray(list) ? list : [])
    .map((h) => String(h.HotelCode || h.Code || h.hotelCode || ""))
    .filter(Boolean)
    .slice(0, 100);
  hotelCodeCache.set(key, { codes, expires: Date.now() + 6 * 60 * 60 * 1000 });
  return codes;
}

export async function tboSearchHotels({ city, checkin, nights, adults, children }) {
  const cityId = await resolveCityCode(city);
  if (!cityId) {
    const err = new Error(`TBO city code not found for ${city}.`);
    err.status = 400;
    throw err;
  }
  const codes = await hotelCodesForCity(cityId);
  if (!codes.length) {
    const err = new Error(`No TBO hotels for city ${city}.`);
    err.status = 404;
    throw err;
  }
  const checkIn = String(checkin).slice(0, 10);
  const n = Math.min(14, Math.max(1, Number(nights) || 1));
  const out = new Date(`${checkIn}T12:00:00Z`);
  out.setUTCDate(out.getUTCDate() + n);
  const checkOut = out.toISOString().slice(0, 10);
  const adultCount = Math.min(6, Math.max(1, Number(adults) || 2));
  const childCount = Math.min(4, Math.max(0, Number(children) || 0));
  const url = env("TBO_HOTEL_SEARCH_URL", DEFAULT_HOTEL_SEARCH);
  const data = await tboJson(url, {
    auth: "basic",
    body: {
      CheckIn: checkIn,
      CheckOut: checkOut,
      HotelCodes: codes.join(","),
      GuestNationality: "IN",
      PaxRooms: [
        {
          Adults: adultCount,
          Children: childCount,
          ChildrenAges: childCount ? Array.from({ length: childCount }, () => 8) : null,
        },
      ],
      ResponseTime: 23.0,
      IsDetailedResponse: true,
      Filters: {
        Refundable: false,
        NoOfRooms: 0,
        MealType: "All",
        StarRating: 0,
      },
    },
  });
  const hotels = data.HotelResult || data.Hotels || data.hotelResult || [];
  return {
    checkIn,
    checkOut,
    nights: n,
    adults: adultCount,
    children: childCount,
    hotels: Array.isArray(hotels) ? hotels : [],
  };
}

export function mapTboHotelResult(hotel, index, { city, nights, adults, children, checkIn, checkOut }) {
  const rooms = hotel.Rooms || hotel.RoomDetails || [];
  const room = Array.isArray(rooms) ? rooms[0] : null;
  const bookingCode = String(room?.BookingCode || hotel.BookingCode || "");
  const totalFare = Number(
    room?.TotalFare ?? room?.NetAmount ?? hotel.TotalFare ?? hotel.Price?.TotalFare ?? 0,
  );
  const net = Math.round(Number.isFinite(totalFare) ? totalFare : 0);
  const priced = applyTboMarkup(net, "hotel");
  const stars = Math.min(5, Math.max(1, Number(hotel.HotelRating || hotel.StarRating || 3) || 3));
  const name = String(hotel.HotelName || hotel.Name || `Hotel ${index + 1}`).slice(0, 120);
  const perNight = nights > 0 ? Math.round(priced.amountInr / nights) : priced.amountInr;
  return {
    ui: {
      name,
      city,
      area: String(hotel.HotelAddress || hotel.Address || hotel.Area || "").slice(0, 80) || city,
      stars,
      pricePerNight: perNight,
      rating: Number(hotel.HotelRating || 4) || 4,
      amenities: Array.isArray(hotel.HotelFacilities)
        ? hotel.HotelFacilities.slice(0, 6).map(String)
        : ["Wi-Fi"],
      image:
        hotel.HotelPicture ||
        hotel.Image ||
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
      description: String(hotel.Description || room?.Name || "TBO live rate").slice(0, 240),
    },
    netInr: priced.netInr,
    markupInr: priced.markupInr,
    amountInr: priced.amountInr,
    payload: {
      provider: "tbo",
      kind: "hotel",
      bookingCode,
      hotelCode: String(hotel.HotelCode || ""),
      hotelName: name,
      checkIn,
      checkOut,
      nights,
      adults,
      children,
      totalFare: net,
    },
  };
}

export async function tboPreBookHotel(bookingCode) {
  const url = env("TBO_HOTEL_PREBOOK_URL", DEFAULT_HOTEL_PREBOOK);
  const data = await tboJson(url, {
    auth: "basic",
    body: { BookingCode: bookingCode, PaymentMode: "Limit" },
  });
  const room = data.HotelResult?.[0]?.Rooms?.[0] || data.Rooms?.[0] || data.Room || {};
  const code = String(room.BookingCode || bookingCode);
  const net = Math.round(Number(room.TotalFare ?? room.NetAmount ?? data.NetAmount ?? 0) || 0);
  return {
    bookingCode: code,
    netInr: net,
    priced: applyTboMarkup(net, "hotel"),
    isPriceChanged: Boolean(data.IsPriceChanged || room.IsPriceChanged),
    raw: data,
  };
}

export async function tboBookHotel({
  bookingCode,
  guestName,
  email,
  phone,
  netAmount,
  clientReferenceId,
  skipPreBook = false,
  preBooked = null,
}) {
  const pre = skipPreBook && preBooked ? preBooked : await tboPreBookHotel(bookingCode);
  const { first, last } = splitName(guestName);
  const url = env("TBO_HOTEL_BOOK_URL", DEFAULT_HOTEL_BOOK);
  const net = pre.netInr > 0 ? pre.netInr : Math.round(Number(netAmount) || 0);
  const data = await tboJson(url, {
    auth: "basic",
    body: {
      BookingCode: pre.bookingCode,
      IsVoucherBooking: true,
      GuestNationality: "IN",
      EndUserIp: env("TBO_END_USER_IP"),
      RequestedBookingMode: 1,
      NetAmount: net,
      ClientReferenceId: String(clientReferenceId || "").slice(0, 64),
      HotelRoomsDetails: [
        {
          HotelPassenger: [
            {
              Title: "Mr",
              FirstName: first,
              MiddleName: "",
              LastName: last,
              Email: String(email || "guest@example.com").slice(0, 100),
              Phoneno: String(phone || "9999999999").replace(/\D/g, "").slice(0, 15) || "9999999999",
              PaxType: 1,
              LeadPassenger: true,
              Age: 0,
              PassportNo: null,
              PassportIssueDate: null,
              PassportExpDate: null,
              PAN: null,
              GSTCompanyAddress: null,
              GSTCompanyContactNumber: null,
              GSTCompanyName: null,
              GSTNumber: null,
              GSTCompanyEmail: null,
            },
          ],
        },
      ],
    },
  });
  const confirmation =
    data.ConfirmationNo ||
    data.ConfNumber ||
    data.HotelBookingStatus ||
    data.BookResult?.ConfirmationNo ||
    "";
  const bookingId = String(data.BookingId || data.BookResult?.BookingId || "");
  const status = String(data.HotelBookingStatus || data.Status || "");
  if (!bookingId && !confirmation && /fail|error/i.test(JSON.stringify(data).slice(0, 200))) {
    const err = new Error(data.Error?.ErrorMessage || "TBO hotel book failed.");
    err.status = 502;
    throw err;
  }
  return {
    provider: "tbo",
    kind: "hotel",
    bookingId,
    confirmationNo: String(confirmation),
    status,
    netInr: net,
    priced: pre.priced,
    isPriceChanged: pre.isPriceChanged,
  };
}

/** Re-quote TBO offer; fail if price rose beyond tolerance vs locked INR. */
export function assertTboPriceAcceptable(lockedInr, requoteAmountInr) {
  const locked = Math.round(Number(lockedInr) || 0);
  const next = Math.round(Number(requoteAmountInr) || 0);
  if (!(locked > 0) || !(next > 0)) {
    const err = new Error("TBO re-quote returned invalid price.");
    err.status = 409;
    throw err;
  }
  const tolerance = Math.max(50, Math.round(locked * 0.02));
  if (next > locked + tolerance) {
    const err = new Error(
      `TBO price changed (₹${locked} → ₹${next}). Refund will be arranged.`,
    );
    err.status = 409;
    throw err;
  }
  return true;
}
