import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { busCityName, findBusById } from "../data/indiaBuses";
import { formatCatalogPi, formatPiUsdRate } from "../lib/pi";
import { recallBus } from "../lib/travelApi";
import { setCart } from "../lib/storage";
import { PiGcvPrice } from "../components/PiGcvPrice";
import { Steps } from "../components/Steps";

export function BusBook() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const id = params.get("id") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const date = params.get("date") ?? "";
  const passengers = params.get("passengers") ?? params.get("guests") ?? "1";
  const bus = useMemo(() => recallBus(id) || findBusById(id) || null, [id]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [requests, setRequests] = useState("");

  if (!bus) {
    return (
      <div className="page shell empty">
        <p>Bus not found.</p>
        <Link to="/buses" className="btn btn-sea">
          Back to search
        </Link>
      </div>
    );
  }

  const pax = Math.min(6, Math.max(1, Number(passengers) || 1));
  const total = bus.price * pax;
  const origin = from || bus.from;
  const dest = to || bus.to;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setCart({
      kind: "bus",
      id: bus!.id,
      title: `${bus!.operator} ${bus!.busNo}`,
      subtitle: `${busCityName(origin)} → ${busCityName(dest)} · ${date || "Flexible"} · ${bus!.depart}–${bus!.arrive} · ${pax} passenger${pax === 1 ? "" : "s"}`,
      amount: total,
      meta: {
        guests: String(pax),
        passengers: String(pax),
        nights: "1",
        from: origin,
        to: dest,
        date,
        depart: bus!.depart,
        arrive: bus!.arrive,
        busType: bus!.busType,
        guest: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        mobile: phone.trim(),
        requests: requests.trim(),
      },
    });
    navigate("/checkout");
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Passenger details</span>
        <h1>Book your bus</h1>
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
          <h2>Lead passenger</h2>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="name">Full name</label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="field full">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="field full">
              <label htmlFor="phone">Mobile</label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            <div className="field full">
              <label htmlFor="requests">Special requests</label>
              <textarea
                id="requests"
                value={requests}
                onChange={(e) => setRequests(e.target.value)}
                placeholder="Window seat, boarding point preference…"
              />
            </div>
          </div>
          <div className="btn-row mt-125">
            <button type="submit" className="btn btn-primary">
              Continue to payment
            </button>
            <Link
              to={`/buses/results?from=${origin}&to=${dest}&date=${date}&passengers=${pax}&guests=${pax}`}
              className="btn btn-ghost"
            >
              Change bus
            </Link>
          </div>
        </form>

        <aside className="panel">
          <h2>Trip summary</h2>
          <img src={bus.image} alt="" className="hotel-summary-img" />
          <div className="summary-row">
            <span>Operator</span>
            <span>
              {bus.operator} · {bus.busNo}
            </span>
          </div>
          <div className="summary-row">
            <span>Type</span>
            <span>{bus.busType}</span>
          </div>
          <div className="summary-row">
            <span>Route</span>
            <span>
              {busCityName(origin)} → {busCityName(dest)}
            </span>
          </div>
          <div className="summary-row">
            <span>Date</span>
            <span>{date || "Flexible"}</span>
          </div>
          <div className="summary-row">
            <span>Departure</span>
            <span>
              {bus.depart} → {bus.arrive} ({bus.duration})
            </span>
          </div>
          <div className="summary-row">
            <span>Passengers</span>
            <span>{pax}</span>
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
