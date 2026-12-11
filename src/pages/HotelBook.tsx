import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { cityName, hotels } from "../data/mock";
import { formatCatalogPi, formatPiUsdRate } from "../lib/pi";
import { recallHotel } from "../lib/travelApi";
import { setCart } from "../lib/storage";
import { PiGcvPrice } from "../components/PiGcvPrice";
import { Steps } from "../components/Steps";

export function HotelBook() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const id = params.get("id") ?? "";
  const checkin = params.get("checkin") ?? "";
  const checkOut = params.get("checkout") ?? "";
  const nights = Number(params.get("nights") ?? "3");
  const adults = params.get("adults") ?? params.get("passengers") ?? params.get("guests") ?? "2";
  const children = params.get("children") ?? params.get("child") ?? "0";
  const guests = String(Number(adults) + Number(children) || Number(adults) || 2);
  const hotel = useMemo(() => recallHotel(id) || hotels.find((h) => h.id === id) || null, [id]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [requests, setRequests] = useState("");

  if (!hotel) {
    return (
      <div className="page shell empty">
        <p>Hotel not found.</p>
        <Link to="/hotels" className="btn btn-sea">
          Back to search
        </Link>
      </div>
    );
  }

  const total =
    typeof (hotel as { totalInr?: number }).totalInr === "number" &&
    Number((hotel as { totalInr?: number }).totalInr) > 0
      ? Number((hotel as { totalInr?: number }).totalInr)
      : hotel.pricePerNight * Math.max(1, nights);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setCart({
      kind: "hotel",
      id: hotel!.id,
      title: hotel!.name,
      subtitle: `${cityName(hotel!.city)} · ${checkin || "Flexible"}${checkOut ? ` → ${checkOut}` : ""} · ${nights} night${nights === 1 ? "" : "s"}`,
      amount: total,
      meta: {
        guests,
        passengers: guests,
        adults,
        children,
        nights: String(nights),
        checkin,
        checkout: checkOut,
        guest: name.trim(),
        email: email.trim(),
        requests: requests.trim(),
      },
    });
    navigate("/checkout");
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Guest details</span>
        <h1>Book your stay</h1>
        <p>{formatPiUsdRate()}</p>
        <Steps
          items={[
            { label: "Search", state: "done" },
            { label: "Select", state: "done" },
            { label: "Book", state: "active" },
            { label: "Pay", state: "todo" },
          ]}
        />
      </div>

      <div className="shell book-layout">
        <form className="panel" onSubmit={onSubmit}>
          <h2>Guest</h2>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="name">Lead guest name</label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="field full">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field full">
              <label htmlFor="requests">Special requests</label>
              <textarea
                id="requests"
                value={requests}
                onChange={(e) => setRequests(e.target.value)}
                placeholder="Late check-in, twin beds, quiet floor…"
              />
            </div>
          </div>
          <div className="btn-row mt-125">
            <button type="submit" className="btn btn-primary">
              Continue to payment
            </button>
            <Link
              to={`/hotels/results?city=${hotel.city}&checkin=${checkin}&checkout=${checkOut}&nights=${nights}&adults=${adults}&children=${children}&passengers=${guests}&guests=${guests}`}
              className="btn btn-ghost"
            >
              Change hotel
            </Link>
          </div>
        </form>

        <aside className="panel">
          <h2>Stay summary</h2>
          <img
            src={hotel.image}
            alt=""
            className="hotel-summary-img"
          />
          <div className="summary-row">
            <span>Hotel</span>
            <span>{hotel.name}</span>
          </div>
          <div className="summary-row">
            <span>Location</span>
            <span>
              {hotel.area}, {cityName(hotel.city)}
            </span>
          </div>
          <div className="summary-row">
            <span>Check-in</span>
            <span>{checkin || "Flexible"}</span>
          </div>
          <div className="summary-row">
            <span>CHECK-OUT</span>
            <span>{checkOut || "—"}</span>
          </div>
          <div className="summary-row">
            <span>PASSENGER</span>
            <span>
              {adults} Adult{adults === "1" ? "" : "s"}
              {Number(children) > 0 ? `, ${children} Child${children === "1" ? "" : "ren"}` : ""}
            </span>
          </div>
          <div className="summary-row">
            <span>Nights</span>
            <span>{nights}</span>
          </div>
          <div className="summary-row">
            <span>Total</span>
            <span>{formatCatalogPi(total)}</span>
          </div>
          <PiGcvPrice inr={total} className="pi-gcv-price pi-gcv-price--end" />
        </aside>
      </div>
    </div>
  );
}
