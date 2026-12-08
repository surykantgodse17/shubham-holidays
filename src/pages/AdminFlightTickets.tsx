import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { browserSessionHeaders, ensureCsrfToken } from "../lib/csrf";

type Props = {
  adminKey?: string;
  embedded?: boolean;
};

/**
 * Admin-only: upload a confirmed ticket PDF for a paid Order ID.
 * Auth: X-Admin-Key = FLIGHT_TICKET_ADMIN_KEY (server env). Key stays in sessionStorage only.
 */
export function AdminFlightTickets({ adminKey: keyProp, embedded = false }: Props) {
  const [adminKey, setAdminKey] = useState(() => {
    if (keyProp) return keyProp;
    try {
      return sessionStorage.getItem("sh_flight_admin_key") || "";
    } catch {
      return "";
    }
  });
  const [orderId, setOrderId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (keyProp) setAdminKey(keyProp);
  }, [keyProp]);

  async function onUpload(e: FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("");
    const key = (keyProp || adminKey).trim();
    if (!key) {
      setError("Enter the admin key.");
      return;
    }
    if (!orderId.trim()) {
      setError("Enter the Order ID.");
      return;
    }
    if (!file) {
      setError("Choose a PDF file.");
      return;
    }
    if (file.type && file.type !== "application/pdf") {
      setError("File must be a PDF.");
      return;
    }

    setBusy(true);
    try {
      try {
        sessionStorage.setItem("sh_flight_admin_key", key);
      } catch {
        /* ignore */
      }
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
      const pdfBase64 = btoa(binary);

      await ensureCsrfToken();
      const res = await fetch("/api/flight-orders/ticket", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Admin-Key": key,
          ...browserSessionHeaders(),
        },
        body: JSON.stringify({
          orderId: orderId.trim(),
          filename: file.name,
          contentType: "application/pdf",
          pdfBase64,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; filename?: string; bytes?: number };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Upload failed.");
      }
      setStatus(
        `Uploaded ${data.filename || file.name} (${data.bytes ?? file.size} bytes) for ${orderId.trim().toUpperCase()}.`,
      );
      setFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={embedded ? undefined : "page"}>
      {!embedded && (
        <div className="shell page-hero">
          <span className="eyebrow">Admin</span>
          <h1>Upload flight ticket</h1>
          <p>Attach the confirmed ticket PDF to a paid Order ID. Customers download it from Flights.</p>
        </div>
      )}
      <div className={embedded ? undefined : "shell"}>
        <form className="panel" onSubmit={onUpload} style={{ maxWidth: 520 }}>
          {embedded ? <h2>Upload flight ticket</h2> : null}
          <div className="form-grid">
            {!embedded && (
              <div className="field full">
                <label htmlFor="admin-key">Admin key</label>
                <input
                  id="admin-key"
                  type="password"
                  autoComplete="off"
                  value={adminKey}
                  onChange={(e) => setAdminKey(e.target.value)}
                  required
                />
              </div>
            )}
            <div className="field full">
              <label htmlFor="admin-order">Order ID</label>
              <input
                id="admin-order"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value.toUpperCase())}
                placeholder="SH-…"
                required
              />
            </div>
            <div className="field full">
              <label htmlFor="admin-pdf">Ticket PDF</label>
              <input
                id="admin-pdf"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
              />
            </div>
          </div>
          {error ? <p className="error-text">{error}</p> : null}
          {status ? <p className="ink-soft mt-085">{status}</p> : null}
          <button type="submit" className="btn btn-primary mt-125" disabled={busy}>
            {busy ? "Uploading…" : "Upload ticket PDF"}
          </button>
        </form>
      </div>
    </div>
  );
}
