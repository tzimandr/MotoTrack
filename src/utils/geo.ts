export type LatLng = { lat: number; lng: number };
export type XY = { x: number; y: number };

const R = 6371; // km

/** Great-circle distance between two points, in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function pathLengthKm(points: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += haversineKm(points[i - 1], points[i]);
  return total;
}

/**
 * Fit one or more GPS lines into a width × height box.
 * Uses a simple equirectangular projection — fine at ride scale.
 */
export function projectLines(
  lines: LatLng[][],
  width: number,
  height: number,
  padding = 18,
): XY[][] {
  const all = lines.flat();
  if (all.length === 0) return lines.map(() => []);
  const midLat = all.reduce((s, p) => s + p.lat, 0) / all.length;
  const kx = Math.cos((midLat * Math.PI) / 180);

  const xs = all.map((p) => p.lng * kx);
  const ys = all.map((p) => -p.lat);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(maxX - minX, 1e-6);
  const spanY = Math.max(maxY - minY, 1e-6);
  const scale = Math.min((width - padding * 2) / spanX, (height - padding * 2) / spanY);
  const offX = (width - spanX * scale) / 2;
  const offY = (height - spanY * scale) / 2;

  return lines.map((line) =>
    line.map((p) => ({
      x: offX + (p.lng * kx - minX) * scale,
      y: offY + (-p.lat - minY) * scale,
    })),
  );
}

/** Smooth SVG path through points (Catmull-Rom → cubic Bézier). */
export function smoothPath(pts: XY[]): string {
  if (pts.length === 0) return '';
  if (pts.length < 3) return `M${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')}`;
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Sample data helper: adds sideways bends between waypoints so fake routes
 * look like mountain roads. `twist` 0 = straight, 1 = very twisty.
 * Deterministic, so the same route always draws the same way.
 */
export function addBends(waypoints: LatLng[], twist: number, perSegment = 4): LatLng[] {
  const out: LatLng[] = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dLat = b.lat - a.lat;
    const dLng = b.lng - a.lng;
    // perpendicular direction
    const nLat = -dLng;
    const nLng = dLat;
    out.push(a);
    for (let k = 1; k <= perSegment; k++) {
      const t = k / (perSegment + 1);
      const wave = Math.sin(t * Math.PI * 2 + i * 1.7) * twist * 0.22;
      out.push({ lat: a.lat + dLat * t + nLat * wave, lng: a.lng + dLng * t + nLng * wave });
    }
  }
  out.push(waypoints[waypoints.length - 1]);
  return out;
}
