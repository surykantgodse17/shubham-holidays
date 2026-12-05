# Shubham Holidays

Brand-first travel booking with **Pay with Pi** (Production / Mainnet).

Flight search calls Amadeus when `AMADEUS_CLIENT_ID` / `AMADEUS_CLIENT_SECRET` are set (still behind browser-session, same-origin, and rate-limit guards). Without those secrets, `/api/flights` returns labeled sample data. Hotel search stays India sample data with a ₹1000 display markup.

Demo Pi rate (exact UI copy): **1 Pi = $314159**.

Pi Developer setup, console clicks, Sandbox vs Pi Browser testing: see the integration guide in the agent store (`docs/pi-network-integration.md`).

## Run locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173` (Hash routes: `/#/flights`, `/#/checkout`).

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Express + Vite on :5173 |
| `npm run build` | Production client build |
| `npm start` | Serve `dist` + `/api/*` |

## Key routes (HashRouter)

`/#/`, `/#/flights`, `/#/flights/results`, `/#/hotels`, `/#/hotels/results`, `/#/explore`, `/#/checkout`, `/#/confirmation`, `/#/bookings`
