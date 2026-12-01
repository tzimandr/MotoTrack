import type { LatLng } from '@/utils/geo';

export type RouteTag = 'twisties' | 'scenic' | 'coastal' | 'gravel';

export type Rider = {
  id: string;
  name: string;
  city: string;
};

export type Bike = {
  id: string;
  name: string;
  year: number;
  note: string;
  km: number;
  main?: boolean;
};

export type Ride = {
  id: string;
  title: string;
  rider: Rider;
  bike: string;
  startedAt: string; // ISO
  distanceKm: number;
  movingTimeSec: number;
  avgSpeedKmh: number;
  maxSpeedKmh: number;
  climbM: number;
  maxLeanDeg: number;
  /** GPS line of the ride */
  points: LatLng[];
  /** The line split at pauses (recorded rides); falls back to `points` */
  segments?: LatLng[][];
  /** Altitude samples in metres, evenly spaced along the ride (empty if unknown) */
  elevation: number[];
  /** Recorded on this phone — can be renamed and deleted */
  own?: boolean;
  likes: number;
  comments: number;
  tags: RouteTag[];
  /** 1–5, from how much the road changes direction */
  curviness: number;
  /** How many riders have ridden it (Discover) */
  riderCount?: number;
  /** Short description shown in Discover, e.g. "Mountain pass" */
  kind?: string;
};

export type Badge = {
  id: string;
  value: string;
  label: string;
  locked?: boolean;
};
