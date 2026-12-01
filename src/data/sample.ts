/**
 * Sample data for building the screens (step 2 of the plan).
 * Replaced by real recordings (step 3) and Supabase (step 4).
 */
import { addBends, type LatLng } from '@/utils/geo';

import type { Badge, Bike, Ride, Rider } from './types';

const ll = (pairs: [number, number][]): LatLng[] => pairs.map(([lat, lng]) => ({ lat, lng }));

/** ISO time `days` ago at hh:mm, so the feed always looks recent. */
function daysAgo(days: number, hh: number, mm: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
}

/** Smooth climb/descent profile through key altitudes. */
function profile(keys: number[], samples = 48): number[] {
  const out: number[] = [];
  for (let i = 0; i < samples; i++) {
    const t = (i / (samples - 1)) * (keys.length - 1);
    const k = Math.floor(t);
    const f = t - k;
    const a = keys[k];
    const b = keys[Math.min(k + 1, keys.length - 1)];
    const eased = (1 - Math.cos(f * Math.PI)) / 2;
    out.push(Math.round(a + (b - a) * eased + Math.sin(i * 1.3) * 8));
  }
  return out;
}

export const me: Rider = { id: 'me', name: 'Dimitrios', city: 'Patras' };
const nikos: Rider = { id: 'nikos', name: 'Nikos Karras', city: 'Patras' };
const eleni: Rider = { id: 'eleni', name: 'Eleni Papadaki', city: 'Aigio' };
const kostas: Rider = { id: 'kostas', name: 'Kostas Lamprou', city: 'Nafpaktos' };

// ── Route shapes (rough real geography around Patras) ─────────────────────
const panachaiko = addBends(
  ll([
    [38.2466, 21.7346],
    [38.236, 21.768],
    [38.221, 21.795],
    [38.207, 21.828],
    [38.196, 21.861],
    [38.203, 21.889],
    [38.221, 21.879],
    [38.236, 21.846],
    [38.25, 21.808],
    [38.2466, 21.7346],
  ]),
  0.55,
);

const kalavryta = addBends(
  ll([
    [38.2466, 21.7346],
    [38.256, 21.818],
    [38.24, 21.9],
    [38.21, 21.968],
    [38.168, 22.018],
    [38.121, 22.043],
    [38.088, 22.079],
    [38.058, 22.093],
    [38.032, 22.112],
  ]),
  0.8,
);

const coast = addBends(
  ll([
    [38.3, 21.79],
    [38.326, 21.772],
    [38.341, 21.787],
    [38.357, 21.802],
    [38.374, 21.816],
    [38.393, 21.83],
  ]),
  0.2,
);

const vouraikos = addBends(
  ll([
    [38.198, 22.193],
    [38.17, 22.18],
    [38.14, 22.166],
    [38.11, 22.145],
    [38.075, 22.128],
    [38.032, 22.112],
  ]),
  1,
);

const achaiaHills = addBends(
  ll([
    [38.2466, 21.7346],
    [38.21, 21.72],
    [38.17, 21.735],
    [38.13, 21.77],
    [38.1, 21.82],
    [38.13, 21.86],
    [38.18, 21.83],
    [38.22, 21.78],
    [38.2466, 21.7346],
  ]),
  0.6,
);

const panachaikoGravel = addBends(
  ll([
    [38.2466, 21.7346],
    [38.232, 21.79],
    [38.214, 21.84],
    [38.2, 21.873],
    [38.192, 21.895],
  ]),
  0.7,
);

// ── Rides ─────────────────────────────────────────────────────────────────
export const rides: Ride[] = [
  {
    id: 'r-panachaiko-sunrise',
    title: 'Panachaiko sunrise loop',
    rider: nikos,
    bike: 'Yamaha MT-07',
    startedAt: daysAgo(2, 7, 12),
    distanceKm: 86.4,
    movingTimeSec: 6720,
    avgSpeedKmh: 46,
    maxSpeedKmh: 121,
    climbM: 1180,
    maxLeanDeg: 41,
    points: panachaiko,
    elevation: profile([20, 240, 610, 980, 1120, 760, 300, 20]),
    likes: 24,
    comments: 5,
    tags: ['twisties', 'scenic'],
    curviness: 4,
  },
  {
    id: 'r-eleni-coast',
    title: 'Evening run to Nafpaktos',
    rider: eleni,
    bike: 'Triumph Trident 660',
    startedAt: daysAgo(3, 16, 40),
    distanceKm: 46.2,
    movingTimeSec: 3540,
    avgSpeedKmh: 47,
    maxSpeedKmh: 104,
    climbM: 210,
    maxLeanDeg: 33,
    points: coast,
    elevation: profile([5, 40, 12, 60, 18, 8]),
    likes: 17,
    comments: 2,
    tags: ['coastal', 'scenic'],
    curviness: 2,
  },
  {
    id: 'r-kostas-vouraikos',
    title: 'Vouraikos gorge, finally dry',
    rider: kostas,
    bike: 'KTM 890 Adventure',
    startedAt: daysAgo(5, 10, 5),
    distanceKm: 72.0,
    movingTimeSec: 5880,
    avgSpeedKmh: 44,
    maxSpeedKmh: 112,
    climbM: 960,
    maxLeanDeg: 43,
    points: vouraikos,
    elevation: profile([10, 180, 420, 610, 730]),
    likes: 41,
    comments: 9,
    tags: ['twisties', 'scenic'],
    curviness: 5,
  },
];

/** The signed-in rider's own rides (Rides tab + Profile). */
export const myRides: Ride[] = [
  {
    id: 'm-kalavryta',
    title: 'Patras → Kalavryta',
    rider: me,
    bike: 'Yamaha MT-07',
    startedAt: daysAgo(2, 9, 14),
    distanceKm: 78.2,
    movingTimeSec: 6060,
    avgSpeedKmh: 46,
    maxSpeedKmh: 128,
    climbM: 1240,
    maxLeanDeg: 44,
    points: kalavryta,
    elevation: profile([10, 120, 380, 520, 760, 940, 1012, 760]),
    likes: 12,
    comments: 3,
    tags: ['twisties', 'scenic'],
    curviness: 5,
  },
  {
    id: 'm-achaia-hills',
    title: 'Achaia hills after work',
    rider: me,
    bike: 'Yamaha MT-07',
    startedAt: daysAgo(6, 18, 2),
    distanceKm: 94.6,
    movingTimeSec: 7260,
    avgSpeedKmh: 47,
    maxSpeedKmh: 117,
    climbM: 890,
    maxLeanDeg: 39,
    points: achaiaHills,
    elevation: profile([20, 160, 420, 610, 480, 260, 20]),
    likes: 8,
    comments: 1,
    tags: ['twisties'],
    curviness: 4,
  },
  {
    id: 'm-panachaiko-gravel',
    title: 'Panachaiko summit, gravel finish',
    rider: me,
    bike: 'Honda CRF300L',
    startedAt: daysAgo(11, 8, 30),
    distanceKm: 38.1,
    movingTimeSec: 4320,
    avgSpeedKmh: 32,
    maxSpeedKmh: 84,
    climbM: 1520,
    maxLeanDeg: 29,
    points: panachaikoGravel,
    elevation: profile([20, 300, 720, 1180, 1560, 1926]),
    likes: 19,
    comments: 4,
    tags: ['gravel', 'scenic'],
    curviness: 4,
  },
  {
    id: 'm-coast-commute',
    title: 'Rio bridge coffee run',
    rider: me,
    bike: 'Yamaha MT-07',
    startedAt: daysAgo(14, 17, 45),
    distanceKm: 31.4,
    movingTimeSec: 2460,
    avgSpeedKmh: 46,
    maxSpeedKmh: 96,
    climbM: 140,
    maxLeanDeg: 27,
    points: coast,
    elevation: profile([5, 30, 12, 40, 8]),
    likes: 4,
    comments: 0,
    tags: ['coastal'],
    curviness: 2,
  },
];

/** Popular routes shown in Discover. */
export const discoverRoutes: Ride[] = [
  {
    ...rides[2],
    id: 'd-vouraikos',
    title: 'Kalavryta via Vouraikos',
    kind: 'Mountain pass',
    riderCount: 1200,
    distanceKm: 72,
    curviness: 5,
    tags: ['twisties', 'scenic'],
  },
  {
    ...rides[1],
    id: 'd-rio-nafpaktos',
    title: 'Rio – Nafpaktos coast',
    kind: 'Coastal',
    riderCount: 860,
    distanceKm: 46,
    curviness: 3,
    tags: ['coastal', 'scenic'],
  },
  {
    ...myRides[2],
    id: 'd-panachaiko-summit',
    title: 'Panachaiko summit',
    kind: 'Gravel finish',
    riderCount: 410,
    distanceKm: 38,
    curviness: 4,
    tags: ['gravel', 'twisties'],
  },
  {
    ...myRides[1],
    id: 'd-achaia-hills',
    title: 'Achaia hills loop',
    kind: 'Backroads',
    riderCount: 290,
    distanceKm: 95,
    curviness: 4,
    tags: ['twisties'],
  },
  {
    ...myRides[0],
    id: 'd-patras-kalavryta',
    title: 'Patras → Kalavryta classic',
    kind: 'Mountain road',
    riderCount: 740,
    distanceKm: 78,
    curviness: 5,
    tags: ['twisties', 'scenic'],
  },
];

export const allRides: Ride[] = [...rides, ...myRides, ...discoverRoutes];

export function findRide(id: string): Ride | undefined {
  return allRides.find((r) => r.id === id);
}

export const bikes: Bike[] = [
  { id: 'b1', name: 'Yamaha MT-07', year: 2021, note: 'main bike · service in 820 km', km: 3920, main: true },
  { id: 'b2', name: 'Honda CRF300L', year: 2023, note: 'gravel days', km: 892 },
];

export const badges: Badge[] = [
  { id: 'k1000', value: '1000', label: 'km in a month' },
  { id: 'lean45', value: '45°', label: 'lean club' },
  { id: 'passes', value: '10', label: 'passes · locked', locked: true },
];

export const profileStats = {
  followers: 128,
  following: 96,
  yearKm: 4812,
  yearRides: 63,
  yearHours: 118,
  /** km per month, Jan → current month */
  monthlyKm: [160, 240, 440, 600, 720, 800, 1000, 880, 680, 560, 960],
};

export const weekStats = {
  km: 312,
  timeSec: 6 * 3600 + 40 * 60,
  rides: 4,
  changePct: 18,
};

/** Route the Record screen follows while simulating a ride (step 2 only). */
export const simulatedRoute = panachaiko;
export const simulatedElevation = rides[0].elevation;
