import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { buses, cityName, formatINR } from "../data/mock";
import { formatPiUsdRate } from "../lib/pi";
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
  const passengers = Number(params.get("passengers") ?? "1");
  const bus = useMemo(() => recallBus(id) || buses.find((b) => b.id === id) || null, [id]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [seatPref, setSeatPref] = useState("");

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

  const total = bus.price * Math.max(1, passengers);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setCart({
      kind: "bus",
      id: bus!.id,
      title: `${bus!.operator} ${bus!.busNo}`,
      subtitle: `${cityName(from || bus!.from)} → ${cityName(to || bus!.to)} · ${date || "Flexible"} · ${passengers} seat${passengers === 1 ? "" : "s"}`,
      amount: total,
      meta: {
        guests: String(Math.max(1, passengers)),
        nights: "1",
        guest: name.trim(),
        passenger: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        seatPref: seatPref.trim(),
        from: from || bus!.from,
        to: to || bus!.to,
        date: date || "",
        busType: bus!.busType,
      },
    });
    navigate("/checkout");
  }

  return (
    <div className="page">
      <div className="shell page-hero">
        <span className="eyebrow">Passenger details</span>
        <h1>Book your seat</h1>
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
          <h2>Passenger</h2>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="name">Lead passenger name</label>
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
              <label htmlFor="phone">Phone</label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="field full">
              <label htmlFor="seatPref">Seat preference</label>
              <textarea
                id="seatPref"
                value={seatPref}
                onChange={(e) => setSeatPref(e.target.value)}
                placeholder="Window, lower berth, aisle…"
              />
            </div>
          </div>
          <div className="btn-row mt-125">
            <button type="submit" className="btn btn-primary">
              Continue to payment
            </button>
            <Link
              to={`/buses/results?from=${from || bus.from}&to=${to || bus.to}&date=${date}&passengers=${passengers}`}
              className="btn btn-ghost"
            >
              Change bus
            </Link>
          </div>
        </form>

        <aside className="panel">
          <h2>Trip summary</h2>
          <div className="summary-row">
            <span>Operator</span>
            <span>
              {bus.operator} · {bus.busNo}
            </span>
          </div>
          <div className="summary-row">
            <span>Route</span>
            <span>
              {cityName(from || bus.from)} → {cityName(to || bus.to)}
            </span>
          </div>
          <div className="summary-row">
            <span>Coach</span>
            <span>{bus.busType}</span>
          </div>
          <div className="summary-row">
            <span>Timing</span>
            <span>
              {bus.depart} → {bus.arrive} ({bus.duration})
            </span>
          </div>
          <div className="summary-row">
            <span>Passengers</span>
            <span>{passengers}</span>
          </div>
          <div className="summary-row">
            <span>Total</span>
            <span>{formatINR(total)}</span>
          </div>
          <PiGcvPrice inr={total} className="pi-gcv-price pi-gcv-price--end" />
        </aside>
      </div>
    </div>
  );
}
