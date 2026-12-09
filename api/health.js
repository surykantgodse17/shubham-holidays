import { travelSearchMode } from "../server/travel.js";

export async function GET() {
  const mode = travelSearchMode();
  return Response.json({
    ok: true,
    searchMode: mode === "tbo" || mode === "amadeus" ? "live" : "sample",
    provider: mode,
    piRate: "1 Pi = $314159",
  });
}

export default async function handler(_req, res) {
  const response = await GET();
  const body = await response.text();
  res.status(response.status).setHeader("Content-Type", "application/json").send(body);
}
