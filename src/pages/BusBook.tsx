import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { busCityName, findBusById } from "../data/indiaBuses";
import { formatPiUsdRate } from "../lib/pi";
import { fetchBusSeatLayout, recallBus } from "../lib/travelApi";
import { setCart } from "../lib/storage";
import { TriplePrice } from "../components/TriplePrice";
import { Steps } from "../components/Steps";
import { isRealBusPhoto } from "../lib/busPhoto";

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
  const [seatLayoutLoading, setSeatLayoutLoading] = useState(false);
  const [seatLayoutError, setSeatLayoutError] = useState("");
  const [availableSeats, setAvailableSeats] = useState<
    { no: string; fare: number; available: boolean }[]
  >([]);
  const [boardingPoints, setBoardingPoints] = useState<
    { id: string; name: string; time: string }[]
  >([]);
  const [droppingPoints, setDroppingPoints] = useState<
    { id: string; name: string; time: string }[]
  >([]);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [boardingId, setBoardingId] = useState("");
  const [droppingId, setDroppingId] = useState("");

  const pax = Math.min(6, Math.max(1, Number(passengers) || 1));
  const isLive = Boolean(bus?.live && bus?.tripId);

  useEffect(() => {
    if (!bus?.tripId || !bus.live) return;
    let cancelled = false;
    setSeatLayoutLoading(true);
    setSeatLayoutError("");
    fetchBusSeatLayout(bus.tripId)
      .then((layout) => {
        if (cancelled) return;
        setAvailableSeats(layout.seats.filter((s) => s.available));
        setBoardingPoints(layout.boardingPoints);
        setDroppingPoints(layout.droppingPoints);
        setBoardingId(layout.boardingPoints[0]?.id || "");
        setDroppingId(layout.droppingPoints[0]?.id || "");
      })
      .catch(() => {
        if (cancelled) return;
        setSeatLayoutError("Bus service is temporarily unavailable.");
      })
      .finally(() => {
        if (!cancelled) setSeatLayoutLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bus?.live, bus?.tripId]);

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

  const origin = from || bus.from;
  const dest = to || bus.to;

  const seatFares = selectedSeats.map(
    (no) => availableSeats.find((s) => s.no === no)?.fare || bus.price,
  );
  const totalFromSeats =
    isLive && selectedSeats.length === pax
      ? seatFares.reduce((a, b) => a + b, 0)
      : bus.price * pax;
  const total = totalFromSeats;
  const checkoutProductId =
    isLive && selectedSeats.length === pax ? `bus-inr-${total}` : bus.id;

  function toggleSeat(no: string) {
    setSelectedSeats((prev) => {
      if (prev.includes(no)) return prev.filter((s) => s !== no);
      if (prev.length >= pax) return prev;
      return [...prev, no];
    });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (isLive && selectedSeats.length !== pax) {
      setSeatLayoutError(`Select ${pax} seat${pax === 1 ? "" : "s"} to continue.`);
      return;
    }
    setCart({
      kind: "bus",
      id: checkoutProductId,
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
        ...(isLive
          ? {
              liveTripId: bus!.tripId || "",
              boardingId: boardingId || "",
              droppingId: droppingId || "",
              seatNos: selectedSeats.join(","),
              seatFares: seatFares.join(","),
            }
          : {}),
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
            {isLive ? (
              <>
                <div className="field full">
                  <label>Seats ({pax} required)</label>
                  {seatLayoutLoading ? <p className="ink-soft">Loading seats…</p> : null}
                  {seatLayoutError ? <p className="error-text">{seatLayoutError}</p> : null}
                  <div className="seat-pick-grid">
                    {availableSeats.slice(0, 48).map((s) => (
                      <button
                        key={s.no}
                        type="button"
                        className={`btn btn-ghost seat-pick${selectedSeats.includes(s.no) ? " seat-pick--on" : ""}`}
                        onClick={() => toggleSeat(s.no)}
                      >
                        {s.no}
                        <span className="seat-pick-fare">₹{s.fare}</span>
                      </button>
                    ))}
                  </div>
                </div>
                {boardingPoints.length > 0 ? (
                  <div className="field full">
                    <label htmlFor="boarding">Boarding point</label>
                    <select
                      id="boarding"
                      value={boardingId}
                      onChange={(e) => setBoardingId(e.target.value)}
                    >
                      {boardingPoints.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {p.time}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                {droppingPoints.length > 0 ? (
                  <div className="field full">
                    <label htmlFor="dropping">Dropping point</label>
                    <select
                      id="dropping"
                      value={droppingId}
                      onChange={(e) => setDroppingId(e.target.value)}
                    >
                      {droppingPoints.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {p.time}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </>
            ) : null}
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
          {isRealBusPhoto(bus.image) ? (
            <img src={bus.image} alt="" className="hotel-summary-img" />
          ) : null}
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
          {selectedSeats.length > 0 ? (
            <div className="summary-row">
              <span>Seats</span>
              <span>{selectedSeats.join(", ")}</span>
            </div>
          ) : null}
          <div className="summary-row summary-row-stack">
            <span>Total</span>
            <TriplePrice inr={total} className="triple-price triple-price--end" />
          </div>
        </aside>
      </div>
    </div>
  );
}