/**
 * Uploads finished rides from the phone to Supabase.
 *
 * - The phone copy is the source of truth; the cloud copy is what other riders see.
 * - Safe to run any time and as often as you like: rides are upserted by
 *   (user_id, local_id), so a retry never creates duplicates.
 * - Without signal nothing is lost — rides stay marked "waiting" and go up
 *   the next time the app is opened with a connection.
 */
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import {
  clearPendingDelete,
  countPendingSync,
  getRide,
  listPendingDeletes,
  listRidesToUpload,
  loadSamples,
  markUploaded,
  onRidesChanged,
  onSyncChanged,
  type RideRow,
} from '@/db/rides-db';
import { supabase } from '@/lib/supabase';
import { curvinessScore, elevationProfile, replay } from '@/recording/tracker';
import type { LatLng } from '@/utils/geo';

export type SyncState = 'idle' | 'syncing' | 'offline' | 'error';

export type SyncStatus = {
  state: SyncState;
  /** Rides (and deletions) still waiting to go up */
  pending: number;
  lastSyncedAt: number | null;
  lastError: string | null;
};

// ── Tiny shared store so any screen can show the status ────────────────────
let status: SyncStatus = { state: 'idle', pending: 0, lastSyncedAt: null, lastError: null };
const statusListeners = new Set<(s: SyncStatus) => void>();
function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch };
  statusListeners.forEach((fn) => fn(status));
}

export function useSyncStatus(): SyncStatus {
  const [s, setS] = useState(status);
  useEffect(() => {
    statusListeners.add(setS);
    setS(status);
    return () => {
      statusListeners.delete(setS);
    };
  }, []);
  return s;
}

// ── The sync itself ─────────────────────────────────────────────────────────
let running: Promise<void> | null = null;
let again = false;

/** Upload everything that's waiting. Concurrent calls share one run. */
export function syncRides(userId: string): Promise<void> {
  if (running) {
    again = true; // something changed mid-run: go round once more afterwards
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await syncOnce(userId);
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

async function syncOnce(userId: string) {
  setStatus({ state: 'syncing', lastError: null });
  try {
    // 1. Rides deleted on the phone after they were uploaded
    for (const localId of await listPendingDeletes(userId)) {
      const { error } = await supabase.from('rides').delete().eq('user_id', userId).eq('local_id', localId);
      if (error) throw error;
      await clearPendingDelete(localId);
    }

    // 2. New or renamed rides
    for (const row of await listRidesToUpload(userId)) {
      const payload = await buildPayload(row, userId);
      const { error } = await supabase.from('rides').upsert(payload, { onConflict: 'user_id,local_id' });
      if (error) throw error;
      await markUploaded(row.id, row.dirty, Date.now());
    }

    setStatus({ state: 'idle', pending: await countPendingSync(userId), lastSyncedAt: Date.now() });
  } catch (e) {
    const message = errorMessage(e);
    const offline = /network|fetch|timed? ?out|offline|connection/i.test(message);
    setStatus({
      state: offline ? 'offline' : 'error',
      lastError: offline ? null : message,
      pending: await countPendingSync(userId).catch(() => status.pending),
    });
  }
}

/** Shape a phone ride like a row of public.rides. */
async function buildPayload(row: RideRow, userId: string) {
  const samples = await loadSamples(row.id);
  const { segments } = replay(samples);
  const lines = segments.filter((s) => s.length >= 2);
  const first = lines[0]?.[0] ?? row.preview[0];
  const points = segments.flat();
  const elevation = elevationProfile(samples);

  return {
    user_id: userId,
    local_id: row.id,
    title: (row.title.trim() || 'Ride').slice(0, 80),
    bike_name: row.bike || null,
    started_at: new Date(row.startedAt).toISOString(),
    ended_at: row.endedAt ? new Date(row.endedAt).toISOString() : null,
    distance_m: row.distanceM,
    moving_sec: row.movingSec,
    elapsed_sec: row.elapsedSec,
    max_speed_kmh: row.maxSpeedKmh,
    climb_m: row.climbM,
    max_lean_deg: row.maxLeanDeg,
    curviness: curvinessScore(points.length ? points : row.preview),
    // PostGIS reads these "EWKT" strings straight into the geography columns.
    path: lines.length ? toMultiLineString(lines) : null,
    start_point: first ? `SRID=4326;POINT(${coord(first)})` : null,
    preview: row.preview,
    elevation: elevation ?? null,
  };
}

const coord = (p: LatLng) => `${p.lng.toFixed(6)} ${p.lat.toFixed(6)}`; // WKT is "lng lat"

function toMultiLineString(lines: LatLng[][]): string {
  return `SRID=4326;MULTILINESTRING(${lines.map((l) => `(${l.map(coord).join(',')})`).join(',')})`;
}

function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return 'Upload failed';
}

// ── Hooks ───────────────────────────────────────────────────────────────────

/**
 * Keeps rides uploaded while signed in: on start, when a ride is saved / renamed /
 * deleted, and whenever the app comes back to the foreground. Mount once.
 */
export function useAutoSync(userId: string | null) {
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const soon = (ms = 1500) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        syncRides(userId).catch(() => {});
      }, ms);
    };

    soon(500);
    const offRides = onRidesChanged(() => soon());

    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') soon(500);
    });

    // While something is waiting (e.g. no signal on the road), retry every 2 minutes.
    const retry = setInterval(() => {
      if (status.pending > 0 && status.state !== 'syncing') soon(0);
    }, 120_000);

    return () => {
      if (timer) clearTimeout(timer);
      offRides();
      sub.remove();
      clearInterval(retry);
    };
  }, [userId]);
}

/** "uploaded" / "pending" for one ride on this phone (undefined while loading). */
export function useRideCloudState(id: string): 'uploaded' | 'pending' | undefined {
  const [state, setState] = useState<'uploaded' | 'pending' | undefined>(undefined);
  const load = useCallback(() => {
    getRide(id)
      .then((r) => setState(r ? (r.dirty > 0 || !r.syncedAt ? 'pending' : 'uploaded') : undefined))
      .catch(() => {});
  }, [id]);
  useEffect(() => {
    load();
    const a = onSyncChanged(load);
    const b = onRidesChanged(load);
    return () => {
      a();
      b();
    };
  }, [load]);
  return state;
}
