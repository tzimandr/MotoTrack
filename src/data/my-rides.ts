/**
 * Your own recorded rides, read from the phone's database and shaped like the
 * Ride type the screens already use.
 */
import { useCallback, useEffect, useState } from 'react';

import { getRide, listRides, loadSamples, onRidesChanged, type RideRow } from '@/db/rides-db';
import { curvinessScore, elevationProfile, replay } from '@/recording/tracker';

import { bikes, findRide, me } from './sample';
import type { Ride } from './types';

export const mainBike = bikes.find((b) => b.main)?.name ?? bikes[0]?.name ?? 'My bike';

/** "Morning ride", "Evening ride"… from the start time. */
export function defaultRideTitle(startedAt: number): string {
  const h = new Date(startedAt).getHours();
  if (h < 5) return 'Night ride';
  if (h < 12) return 'Morning ride';
  if (h < 17) return 'Afternoon ride';
  if (h < 21) return 'Evening ride';
  return 'Night ride';
}

function baseRide(row: RideRow): Ride {
  return {
    id: row.id,
    title: row.title,
    rider: me,
    bike: row.bike,
    startedAt: new Date(row.startedAt).toISOString(),
    distanceKm: row.distanceM / 1000,
    movingTimeSec: row.movingSec,
    avgSpeedKmh: row.movingSec > 0 ? Math.round(row.distanceM / 1000 / (row.movingSec / 3600)) : 0,
    maxSpeedKmh: Math.round(row.maxSpeedKmh),
    climbM: Math.round(row.climbM),
    maxLeanDeg: Math.round(row.maxLeanDeg),
    points: row.preview,
    elevation: [],
    likes: 0,
    comments: 0,
    tags: [],
    curviness: curvinessScore(row.preview),
    own: true,
  };
}

/** All recorded rides, newest first. Updates when a ride is saved, renamed or deleted. */
export function useMyRides() {
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const rows = await listRides();
      setRides(rows.map(baseRide));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read rides');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    return onRidesChanged(refresh);
  }, [refresh]);

  return { rides, loading, error, refresh };
}

/**
 * One ride with its full GPS line. Looks in sample data first (feed / discover),
 * then on the phone. `undefined` while loading, `null` if not found.
 */
export function useRide(id: string): Ride | null | undefined {
  const sample = findRide(id);
  const [ride, setRide] = useState<Ride | null | undefined>(sample ?? undefined);

  useEffect(() => {
    if (sample) return;
    let alive = true;
    const load = async () => {
      const row = await getRide(id);
      if (!row) {
        if (alive) setRide(null);
        return;
      }
      const samples = await loadSamples(id);
      const { segments } = replay(samples);
      const points = segments.flat();
      if (alive) {
        setRide({
          ...baseRide(row),
          points,
          segments,
          elevation: elevationProfile(samples) ?? [],
          curviness: curvinessScore(points),
        });
      }
    };
    load().catch(() => alive && setRide(null));
    const off = onRidesChanged(() => {
      load().catch(() => {});
    });
    return () => {
      alive = false;
      off();
    };
  }, [id, sample]);

  return ride;
}
