/** Display line for a saved Education Fees place. Does not invent a city. */
export function formatEducationFeesPlaceLine(saved: string): string {
  const text = String(saved || "").trim();
  if (!text) return "";
  const match = /^IND-([A-Za-z0-9]+)-(.+)$/.exec(text);
  if (!match) return text;
  return `IND - ${match[1]} - ${match[2]}`;
}
