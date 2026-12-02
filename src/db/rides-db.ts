/**
 * Rides stored on the phone (SQLite). Points are written DURING the ride,
 * so a dead battery or a crash never loses more than a few seconds.
 * Finished rides are uploaded to Supabase by `src/sync/ride-sync.ts`;
 * this stays the offline copy.
 */
import * as SQLite from 'expo-sqlite';

import type { Sample, TrackStats } from '@/recording/tracker';
import type { LatLng } from '@/utils/geo';

export type RideStatus = 'recording' | 'finished';

export type RideRow = {
  id: string;
  title: string;
  bike: string;
  startedAt: number;
  endedAt: number | null;
  status: RideStatus;
  distanceM: number;
  movingSec: number;
  elapsedSec: number;
  maxSpeedKmh: number;
  climbM: number;
  maxLeanDeg: number;
  /** Thinned line for list thumbnails */
  preview: LatLng[];
  /** Supabase user this ride belongs to (null = recorded before signing in, claimed on first sync) */
  userId: string | null;
  /** When it was last uploaded (null = never) */
  syncedAt: number | null;
  /** > 0 = changed since the last upload */
  dirty: number;
};

type DbRide = {
  id: string;
  title: string;
  bike: string | null;
  started_at: number;
  ended_at: number | null;
  status: RideStatus;
  distance_m: number;
  moving_sec: number;
  elapsed_sec: number;
  max_speed_kmh: number;
  climb_m: number;
  max_lean_deg: number;
  preview: string | null;
  user_id: string | null;
  synced_at: number | null;
  dirty: number;
};

type DbPoint = {
  t: number;
  lat: number;
  lng: number;
  alt: number | null;
  speed: number | null;
  accuracy: number | null;
  alt_accuracy: number | null;
  heading: number | null;
  segment: number;
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function db(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const d = await SQLite.openDatabaseAsync('serpantina.db');
      await migrate(d);
      return d;
    })();
    dbPromise.catch(() => {
      dbPromise = null; // allow a retry next time
    });
  }
  return dbPromise;
}

async function migrate(d: SQLite.SQLiteDatabase) {
  await d.execAsync('PRAGMA journal_mode = WAL;');
  const row = await d.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version < 1) {
    await d.execAsync(`
      CREATE TABLE IF NOT EXISTS rides (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        bike TEXT,
        started_at INTEGER NOT NULL,
        ended_at INTEGER,
        status TEXT NOT NULL,
        distance_m REAL NOT NULL DEFAULT 0,
        moving_sec REAL NOT NULL DEFAULT 0,
        elapsed_sec REAL NOT NULL DEFAULT 0,
        max_speed_kmh REAL NOT NULL DEFAULT 0,
        climb_m REAL NOT NULL DEFAULT 0,
        max_lean_deg REAL NOT NULL DEFAULT 0,
        preview TEXT
      );
      CREATE TABLE IF NOT EXISTS points (
        ride_id TEXT NOT NULL,
        seq INTEGER NOT NULL,
        t INTEGER NOT NULL,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        alt REAL,
        speed REAL,
        accuracy REAL,
        alt_accuracy REAL,
        heading REAL,
        segment INTEGER NOT NULL,
        PRIMARY KEY (ride_id, seq)
      );
      PRAGMA user_version = 1;
    `);
  }
  if (version < 2) {
    // Cloud sync: who owns the ride, when it was uploaded, and whether it changed since.
    await d.execAsync(`
      ALTER TABLE rides ADD COLUMN user_id TEXT;
      ALTER TABLE rides ADD COLUMN synced_at INTEGER;
      ALTER TABLE rides ADD COLUMN dirty INTEGER NOT NULL DEFAULT 1;
      CREATE TABLE IF NOT EXISTS deleted_rides (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL
      );
      PRAGMA user_version = 2;
    `);
  }
}

// ── Change notifications, so lists refresh after a ride is saved/renamed/deleted
const listeners = new Set<() => void>();
export function onRidesChanged(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit() {
  listeners.forEach((fn) => fn());
}

function toRow(r: DbRide): RideRow {
  let preview: LatLng[] = [];
  try {
    preview = r.preview ? (JSON.parse(r.preview) as LatLng[]) : [];
  } catch {
    preview = [];
  }
  return {
    id: r.id,
    title: r.title,
    bike: r.bike ?? '',
    startedAt: r.started_at,
    endedAt: r.ended_at,
    status: r.status,
    distanceM: r.distance_m,
    movingSec: r.moving_sec,
    elapsedSec: r.elapsed_sec,
    maxSpeedKmh: r.max_speed_kmh,
    climbM: r.climb_m,
    maxLeanDeg: r.max_lean_deg,
    preview,
    userId: r.user_id ?? null,
    syncedAt: r.synced_at ?? null,
    dirty: r.dirty ?? 1,
  };
}

function newId(): string {
  return `ride-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function createRide(input: { title: string; bike: string; startedAt: number }): Promise<string> {
  const d = await db();
  const id = newId();
  await d.runAsync(
    'INSERT INTO rides (id, title, bike, started_at, status) VALUES (?, ?, ?, ?, ?)',
    id,
    input.title,
    input.bike,
    input.startedAt,
    'recording',
  );
  return id;
}

/** Append raw GPS samples. `firstSeq` is the index of samples[0] within the ride. */
export async function appendSamples(rideId: string, samples: Sample[], firstSeq: number): Promise<void> {
  if (!samples.length) return;
  const d = await db();
  await d.withExclusiveTransactionAsync(async (txn) => {
    const stmt = await txn.prepareAsync(
      `INSERT OR REPLACE INTO points (ride_id, seq, t, lat, lng, alt, speed, accuracy, alt_accuracy, heading, segment)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    try {
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        await stmt.executeAsync(
          rideId,
          firstSeq + i,
          s.t,
          s.lat,
          s.lng,
          s.alt,
          s.speed,
          s.accuracy,
          s.altAccuracy,
          s.heading,
          s.segment,
        );
      }
    } finally {
      await stmt.finalizeAsync();
    }
  });
}

export async function saveProgress(rideId: string, stats: TrackStats, elapsedSec: number): Promise<void> {
  const d = await db();
  await d.runAsync(
    `UPDATE rides SET distance_m = ?, moving_sec = ?, elapsed_sec = ?, max_speed_kmh = ?, climb_m = ?, max_lean_deg = ?
     WHERE id = ?`,
    stats.distanceM,
    stats.movingSec,
    elapsedSec,
    stats.maxSpeedKmh,
    stats.climbM,
    stats.maxLeanDeg,
    rideId,
  );
}

export async function finishRide(
  rideId: string,
  stats: TrackStats,
  elapsedSec: number,
  preview: LatLng[],
  endedAt: number,
): Promise<void> {
  await saveProgress(rideId, stats, elapsedSec);
  const d = await db();
  await d.runAsync(
    "UPDATE rides SET status = 'finished', ended_at = ?, preview = ?, dirty = dirty + 1 WHERE id = ?",
    endedAt,
    JSON.stringify(preview.map((p) => ({ lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5) }))),
    rideId,
  );
  emit();
}

export async function loadSamples(rideId: string): Promise<Sample[]> {
  const d = await db();
  const rows = await d.getAllAsync<DbPoint>(
    'SELECT t, lat, lng, alt, speed, accuracy, alt_accuracy, heading, segment FROM points WHERE ride_id = ? ORDER BY seq',
    rideId,
  );
  return rows.map((r) => ({
    t: r.t,
    lat: r.lat,
    lng: r.lng,
    alt: r.alt,
    speed: r.speed,
    accuracy: r.accuracy,
    altAccuracy: r.alt_accuracy,
    heading: r.heading,
    segment: r.segment,
  }));
}

export async function countSamples(rideId: string): Promise<number> {
  const d = await db();
  const r = await d.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM points WHERE ride_id = ?', rideId);
  return r?.n ?? 0;
}

export async function listRides(): Promise<RideRow[]> {
  const d = await db();
  const rows = await d.getAllAsync<DbRide>("SELECT * FROM rides WHERE status = 'finished' ORDER BY started_at DESC");
  return rows.map(toRow);
}

export async function getRide(id: string): Promise<RideRow | null> {
  const d = await db();
  const r = await d.getFirstAsync<DbRide>('SELECT * FROM rides WHERE id = ?', id);
  return r ? toRow(r) : null;
}

/** A ride left in "recording" state — the app was closed or crashed mid-ride. */
export async function getUnfinishedRide(): Promise<RideRow | null> {
  const d = await db();
  const r = await d.getFirstAsync<DbRide>(
    "SELECT * FROM rides WHERE status = 'recording' ORDER BY started_at DESC LIMIT 1",
  );
  return r ? toRow(r) : null;
}

export async function renameRide(id: string, title: string): Promise<void> {
  const d = await db();
  await d.runAsync('UPDATE rides SET title = ?, dirty = dirty + 1 WHERE id = ?', title.trim() || 'Ride', id);
  emit();
}

export async function deleteRide(id: string): Promise<void> {
  const d = await db();
  await d.withExclusiveTransactionAsync(async (txn) => {
    // If it was uploaded, remember to delete it from the cloud too (works offline; done on next sync).
    await txn.runAsync(
      'INSERT OR REPLACE INTO deleted_rides (id, user_id) SELECT id, user_id FROM rides WHERE id = ? AND synced_at IS NOT NULL AND user_id IS NOT NULL',
      id,
    );
    await txn.runAsync('DELETE FROM points WHERE ride_id = ?', id);
    await txn.runAsync('DELETE FROM rides WHERE id = ?', id);
  });
  emit();
}

// ── Cloud sync helpers (used by src/sync/ride-sync.ts) ─────────────────────

/**
 * Finished rides of this user that changed since their last upload.
 * Rides recorded before anyone signed in on this phone are given to this user first.
 */
export async function listRidesToUpload(userId: string): Promise<RideRow[]> {
  const d = await db();
  await d.runAsync('UPDATE rides SET user_id = ? WHERE user_id IS NULL', userId);
  const rows = await d.getAllAsync<DbRide>(
    "SELECT * FROM rides WHERE status = 'finished' AND user_id = ? AND dirty > 0 ORDER BY started_at",
    userId,
  );
  return rows.map(toRow);
}

/**
 * Mark a ride as uploaded — but only if it wasn't renamed meanwhile
 * (`dirty` still equals what was uploaded), otherwise it uploads again next time.
 */
export async function markUploaded(id: string, uploadedDirty: number, at: number): Promise<void> {
  const d = await db();
  await d.runAsync('UPDATE rides SET dirty = 0, synced_at = ? WHERE id = ? AND dirty = ?', at, id, uploadedDirty);
  emitSync();
}

export async function listPendingDeletes(userId: string): Promise<string[]> {
  const d = await db();
  const rows = await d.getAllAsync<{ id: string }>('SELECT id FROM deleted_rides WHERE user_id = ?', userId);
  return rows.map((r) => r.id);
}

export async function clearPendingDelete(id: string): Promise<void> {
  const d = await db();
  await d.runAsync('DELETE FROM deleted_rides WHERE id = ?', id);
}

/** How many of this user's rides (and deletions) are still waiting for the cloud. */
export async function countPendingSync(userId: string): Promise<number> {
  const d = await db();
  const a = await d.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM rides WHERE status = 'finished' AND (user_id = ? OR user_id IS NULL) AND dirty > 0",
    userId,
  );
  const b = await d.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM deleted_rides WHERE user_id = ?', userId);
  return (a?.n ?? 0) + (b?.n ?? 0);
}

// Separate from onRidesChanged: an upload doesn't change what the ride looks like,
// so lists and maps don't need to reload — only sync badges do.
const syncListeners = new Set<() => void>();
export function onSyncChanged(fn: () => void): () => void {
  syncListeners.add(fn);
  return () => syncListeners.delete(fn);
}
function emitSync() {
  syncListeners.forEach((fn) => fn());
}
