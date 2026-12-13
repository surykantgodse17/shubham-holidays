/** True only when the live provider supplied an https operator photo. */
export function isRealBusPhoto(url?: string) {
  const u = String(url || "").trim();
  if (!/^https:\/\//i.test(u)) return false;
  if (/unsplash\.com|placeholder|placehold|lorempixel|picsum/i.test(u)) return false;
  return true;
}
