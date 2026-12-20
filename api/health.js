import { travelSearchMode } from "../server/travel.js";
import {
  adminTestMailError,
  handleAdminTestMail,
  isAdminMailTestRequest,
} from "../server/adminTestMail.js";

export async function GET() {
  const mode = travelSearchMode();
  return Response.json({
    ok: true,
    searchMode: mode === "tbo" || mode === "amadeus" ? "live" : "sample",
    provider: mode,
    piRate: "1 Pi = $314159",
  });
}

export async function POST(request) {
  if (!isAdminMailTestRequest(request.url)) {
    return GET();
  }
  try {
    const result = await handleAdminTestMail(request.headers);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const safe = adminTestMailError(err);
    return Response.json({ ok: false, error: safe.error }, { status: safe.status });
  }
}

function requestUrl(req) {
  if (req.url?.startsWith("http")) return req.url;
  return `http://${req.headers.host || "localhost"}${req.url || "/api/health"}`;
}

export default async function handler(req, res) {
  if (req.method === "POST" && isAdminMailTestRequest(requestUrl(req))) {
    const request = new Request(requestUrl(req), { method: "POST", headers: req.headers });
    const response = await POST(request);
    const body = await response.text();
    res.status(response.status).setHeader("Content-Type", "application/json").send(body);
    return;
  }

  if (req.method && req.method !== "GET" && req.method !== "POST" && req.method !== "HEAD") {
    res.status(405).json({ ok: false, error: "Method not allowed." });
    return;
  }

  const response = await GET();
  const body = await response.text();
  res.status(response.status).setHeader("Content-Type", "application/json").send(body);
}
