/**
 * Sunrise and sunset for a place and day (standard sunrise equation,
 * accurate to a couple of minutes — plenty for switching the theme).
 */
const rad = Math.PI / 180;

export function sunTimes(date: Date, lat: number, lng: number): { sunrise: Date; sunset: Date } | null {
  // Days since J2000.0
  const n = Math.round(date.getTime() / 86_400_000 + 2440587.5 - 2451545.0 + 0.0008);
  const jStar = n - lng / 360;
  const M = (357.5291 + 0.98560028 * jStar) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const lambda = (M + C + 180 + 102.9372) % 360;
  const jTransit = 2451545.0 + jStar + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * lambda * rad);
  const decl = Math.asin(Math.sin(lambda * rad) * Math.sin(23.4397 * rad));
  const cosH =
    (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(decl)) / (Math.cos(lat * rad) * Math.cos(decl));
  if (cosH < -1 || cosH > 1) return null; // midnight sun / polar night
  const H = Math.acos(cosH) / rad;
  const toDate = (j: number) => new Date((j - 2440587.5) * 86_400_000);
  return { sunrise: toDate(jTransit - H / 360), sunset: toDate(jTransit + H / 360) };
}

/** True between sunset and sunrise. Falls back to 19:00–07:00 without a location. */
export function isAfterDark(now: Date, place: { lat: number; lng: number } | null): boolean {
  if (place) {
    const t = sunTimes(now, place.lat, place.lng);
    if (t) return now < t.sunrise || now > t.sunset;
  }
  const h = now.getHours();
  return h >= 19 || h < 7;
}
