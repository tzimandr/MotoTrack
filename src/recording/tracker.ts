/**
 * Ride tracker — pure functions, no React, no device APIs.
 * Feed it GPS samples one by one; it filters bad fixes and keeps the ride stats.
 * Because it is pure, a crashed ride can be rebuilt by replaying its saved samples.
 */
import { haversineKm, type LatLng } from '@/utils/geo';

/** One raw GPS fix as stored on the phone. */
export type Sample = {
  t: number; // ms since epoch
  lat: number;
  lng: number;
  alt: number | null; // metres
  speed: number | null; // m/s, null/negative = unknown
  accuracy: number | null; // metres
  altAccuracy: number | null; // metres
  heading: number | null; // degrees clockwise from north, null/negative = unknown
  /** Increases after every pause, so the line isn't joined across a pause. */
  segment: number;
};

export type TrackStats = {
  distanceM: number;
  movingSec: number;
  maxSpeedKmh: number;
  climbM: number;
  maxLeanDeg: number;
  /** Latest values, for the live screen */
  speedKmh: number;
  leanDeg: number; // + right, − left
  altitudeM: number | null;
};

export type TrackerState = {
  stats: TrackStats;
  /** Last fix that passed the filters */
  last: Sample | null;
  /** Heading of the previous kept fix, for turn rate */
  prevHeading: { t: number; deg: number } | null;
  altRef: number | null;
  leanWindow: number[];
};

// ── Tuning ────────────────────────────────────────────────────────────────
const MAX_ACCURACY_M = 35; // ignore fixes worse than this
const MAX_SPEED_MS = 85; // ~306 km/h: anything faster is a GPS jump
const MOVING_MS = 1.1; // ~4 km/h counts as moving
const LEAN_MIN_SPEED_MS = 5.5; // ~20 km/h before lean is meaningful
const CLIMB_STEP_M = 4; // ignore altitude wobble smaller than this
const G = 9.81;

export function createTracker(): TrackerState {
  return {
    stats: {
      distanceM: 0,
      movingSec: 0,
      maxSpeedKmh: 0,
      climbM: 0,
      maxLeanDeg: 0,
      speedKmh: 0,
      leanDeg: 0,
      altitudeM: null,
    },
    last: null,
    prevHeading: null,
    altRef: null,
    leanWindow: [],
  };
}

function bearingDeg(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Smallest signed angle from a to b, in −180…180. */
function angleDiff(a: number, b: number): number {
  return ((b - a + 540) % 360) - 180;
}

/**
 * Add one GPS fix. Returns the new state and whether the fix was kept as part
 * of the route line.
 */
export function addSample(state: TrackerState, s: Sample): { state: TrackerState; kept: boolean } {
  if (s.accuracy == null || s.accuracy > MAX_ACCURACY_M) return { state, kept: false };

  const stats = { ...state.stats };
  const last = state.last;

  // First fix, or first fix after a pause: start a new piece of line.
  if (!last || last.segment !== s.segment) {
    stats.speedKmh = s.speed != null && s.speed >= 0 ? s.speed * 3.6 : 0;
    stats.altitudeM = s.alt;
    return {
      state: { ...state, stats, last: s, prevHeading: null, altRef: s.alt ?? state.altRef, leanWindow: [] },
      kept: true,
    };
  }

  const dt = (s.t - last.t) / 1000;
  if (dt <= 0) return { state, kept: false };

  const d = haversineKm(last, s) * 1000;
  const implied = d / dt;
  if (implied > MAX_SPEED_MS) return { state, kept: false };

  const gpsSpeedOk = s.speed != null && s.speed >= 0;
  const speed = gpsSpeedOk ? (s.speed as number) : implied;
  // A fix far from the last one while GPS says we're slow is a jump, not a ride.
  if (gpsSpeedOk && implied > speed * 3 + 15) return { state, kept: false };
  stats.speedKmh = speed * 3.6;
  if (s.alt != null) stats.altitudeM = s.alt;

  // Standing still: GPS wanders a few metres — don't add that to the distance.
  if (speed < 0.8 && d < Math.max(5, s.accuracy)) {
    stats.leanDeg = 0;
    return { state: { ...state, stats, leanWindow: [] }, kept: false };
  }

  stats.distanceM += d;
  if (speed > MOVING_MS) stats.movingSec += dt;
  if (s.speed != null && s.speed >= 0 && s.accuracy <= 20) {
    stats.maxSpeedKmh = Math.max(stats.maxSpeedKmh, s.speed * 3.6);
  }

  // Climb: only count real rises, not altitude noise.
  let altRef = state.altRef;
  if (s.alt != null && (s.altAccuracy == null || s.altAccuracy <= 15)) {
    if (altRef == null) altRef = s.alt;
    else if (s.alt - altRef >= CLIMB_STEP_M) {
      stats.climbM += s.alt - altRef;
      altRef = s.alt;
    } else if (altRef - s.alt >= CLIMB_STEP_M) altRef = s.alt;
  }

  // Lean estimate from physics: tan(lean) = speed × turn rate / g.
  // Works wherever the phone is (mount or pocket), unlike tilt sensors.
  const heading = s.heading != null && s.heading >= 0 && speed > 4 ? s.heading : d > 5 ? bearingDeg(last, s) : null;
  let prevHeading = state.prevHeading;
  let leanWindow = state.leanWindow;
  if (heading != null) {
    if (prevHeading && s.t - prevHeading.t <= 3000) {
      const turnDt = (s.t - prevHeading.t) / 1000;
      const omega = (angleDiff(prevHeading.deg, heading) * Math.PI) / 180 / turnDt;
      const lean = (Math.atan((speed * omega) / G) * 180) / Math.PI;
      leanWindow = [...leanWindow, lean].slice(-3);
      const smooth = leanWindow.reduce((a, b) => a + b, 0) / leanWindow.length;
      stats.leanDeg = speed >= LEAN_MIN_SPEED_MS ? smooth : 0;
      if (speed >= LEAN_MIN_SPEED_MS && leanWindow.length >= 2 && Math.abs(smooth) <= 60) {
        stats.maxLeanDeg = Math.max(stats.maxLeanDeg, Math.abs(smooth));
      }
    }
    prevHeading = { t: s.t, deg: heading };
  }

  return { state: { stats, last: s, prevHeading, altRef, leanWindow }, kept: true };
}

/** Rebuild a ride from its saved samples. */
export function replay(samples: Sample[]): { state: TrackerState; segments: LatLng[][] } {
  let state = createTracker();
  const segments: LatLng[][] = [];
  let seg = -1;
  for (const s of samples) {
    const r = addSample(state, s);
    state = r.state;
    if (r.kept) {
      if (s.segment !== seg) {
        segments.push([]);
        seg = s.segment;
      }
      segments[segments.length - 1].push({ lat: s.lat, lng: s.lng });
    }
  }
  return { state, segments };
}

/** How twisty a route is, 1–5, from total direction change per km. */
export function curvinessScore(points: LatLng[]): number {
  // Resample about every 40 m so GPS noise doesn't count as curves.
  const pts: LatLng[] = [];
  let acc = 0;
  for (const p of points) {
    if (!pts.length) {
      pts.push(p);
      continue;
    }
    acc += haversineKm(pts[pts.length - 1], p) * 1000;
    if (acc >= 40) {
      pts.push(p);
      acc = 0;
    }
  }
  if (pts.length < 3) return 1;
  let turn = 0;
  let km = 0;
  for (let i = 2; i < pts.length; i++) {
    turn += Math.abs(angleDiff(bearingDeg(pts[i - 2], pts[i - 1]), bearingDeg(pts[i - 1], pts[i])));
    km += haversineKm(pts[i - 1], pts[i]);
  }
  const perKm = km > 0 ? turn / km : 0;
  if (perKm < 40) return 1;
  if (perKm < 80) return 2;
  if (perKm < 140) return 3;
  if (perKm < 220) return 4;
  return 5;
}

/** Evenly spaced altitude samples for the elevation chart (null if no altitude data). */
export function elevationProfile(samples: Sample[], count = 48): number[] | null {
  const alts = samples.filter((s) => s.alt != null).map((s) => s.alt as number);
  if (alts.length < 2) return null;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.round((i / (count - 1)) * (alts.length - 1));
    // average a small window to calm GPS altitude noise
    const lo = Math.max(0, idx - 2);
    const hi = Math.min(alts.length, idx + 3);
    const win = alts.slice(lo, hi);
    out.push(Math.round(win.reduce((a, b) => a + b, 0) / win.length));
  }
  return out;
}

/** Thin a line to at most `max` points (for list thumbnails). */
export function thin(points: LatLng[], max = 80): LatLng[] {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]);
}
