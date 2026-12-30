import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Nav } from "./components/Nav";
import { Footer } from "./components/Footer";
import { AdminDock } from "./components/AdminDock";
import { ScrollToTop } from "./components/ScrollToTop";
import { Home } from "./pages/Home";
import { Flights } from "./pages/Flights";
import { FlightResults } from "./pages/FlightResults";
import { FlightBook } from "./pages/FlightBook";
import { Hotels } from "./pages/Hotels";
import { HotelResults } from "./pages/HotelResults";
import { HotelBook } from "./pages/HotelBook";
import { Buses } from "./pages/Buses";
import { BusResults } from "./pages/BusResults";
import { BusBook } from "./pages/BusBook";
import { Explore } from "./pages/Explore";
import { ExploreDetail } from "./pages/ExploreDetail";
import { Checkout } from "./pages/Checkout";
import { Confirmation } from "./pages/Confirmation";
import { Bookings } from "./pages/Bookings";
import { Contact } from "./pages/Contact";
import { Privacy } from "./pages/Privacy";
import { Terms } from "./pages/Terms";
import { MobileRecharge } from "./pages/MobileRecharge";
import { DthRecharge } from "./pages/DthRecharge";
import { BillPayment, FastagRecharge } from "./pages/BillPayment";
import { BillPaymentHub } from "./pages/BillPaymentHub";
import { AdminHub } from "./pages/AdminHub";
import { AdminFlightTickets } from "./pages/AdminFlightTickets";
import { AdminHotelOrders } from "./pages/AdminHotelOrders";
import { AdminRechargeOrders } from "./pages/AdminRechargeOrders";
import { AiHelpChat } from "./components/AiHelpChat";
import { CelebrationFall } from "./components/CelebrationFall";
import { I18nProvider } from "./i18n/I18nProvider";

function AppChrome() {
  const { pathname } = useLocation();
  const isHome = pathname === "/";

  return (
    <div className="app-frame">
      <ScrollToTop />
      {!isHome && <Nav />}
      {isHome ? (
        <Routes>
          <Route path="/" element={<Home />} />
        </Routes>
      ) : (
      <div className="app-scroll" id="app-scroll">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/flights" element={<Flights />} />
        <Route path="/flights/results" element={<FlightResults />} />
        <Route path="/flights/book" element={<FlightBook />} />
        <Route path="/hotels" element={<Hotels />} />
        <Route path="/hotels/results" element={<HotelResults />} />
        <Route path="/hotels/book" element={<HotelBook />} />
        <Route path="/buses" element={<Buses />} />
        <Route path="/buses/results" element={<BusResults />} />
        <Route path="/buses/book" element={<BusBook />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/explore/:id" element={<ExploreDetail />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/confirmation" element={<Confirmation />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/recharge" element={<MobileRecharge />} />
        <Route path="/recharge/dth" element={<DthRecharge />} />
        <Route path="/recharge/fastag" element={<FastagRecharge />} />
        <Route path="/bills" element={<BillPaymentHub />} />
        <Route path="/bills/:categorySlug" element={<BillPayment />} />
        <Route path="/admin" element={<AdminHub />} />
        <Route path="/admin/flight-tickets" element={<AdminFlightTickets />} />
        <Route path="/admin/hotel-orders" element={<AdminHotelOrders />} />
        <Route
          path="/admin/recharge-orders"
          element={<AdminRechargeOrders splitBills splitFinance />}
        />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Footer />
      </div>
      )}
      <AdminDock />
      <AiHelpChat />
      <CelebrationFall />
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <HashRouter>
        <AppChrome />
      </HashRouter>
    </I18nProvider>
  );
}
