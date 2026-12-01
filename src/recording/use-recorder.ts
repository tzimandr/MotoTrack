import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { defaultRideTitle, mainBike } from '@/data/my-rides';
import {
  appendSamples,
  createRide,
  deleteRide,
  finishRide,
  getUnfinishedRide,
  loadSamples,
  saveProgress,
  type RideRow,
} from '@/db/rides-db';
import type { LatLng } from '@/utils/geo';

import { addSample, createTracker, replay, thin, type Sample, type TrackStats } from './tracker';

export type PermissionState = 'checking' | 'granted' | 'denied' | 'services-off';
export type RecorderStatus = 'idle' | 'recording' | 'paused';

/** Rides shorter than this aren't worth saving (accidental taps). */
export const MIN_RIDE_M = 100;

const FLUSH_EVERY_SAMPLES = 10;
const FLUSH_EVERY_MS = 15_000;

/**
 * Everything the Record screen needs: location permission, live GPS,
 * ride stats, and saving to the phone while riding.
 *
 * Note: inside Expo Go, iOS only delivers GPS while the app is on screen.
 * Background recording arrives with the development build (step 3, part 2).
 */
export function useRecorder() {
  const [permission, setPermission] = useState<PermissionState>('checking');
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [position, setPosition] = useState<LatLng | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [lastFixAt, setLastFixAt] = useState<number | null>(null);
  const [stats, setStats] = useState<TrackStats>(() => createTracker().stats);
  const [segments, setSegments] = useState<LatLng[][]>([]);
  const [rideId, setRideId] = useState<string | null>(null);
  /** Seconds the app spent in the background during a recording (GPS gap) */
  const [backgroundGapSec, setBackgroundGapSec] = useState<number | null>(null);

  const statusRef = useRef<RecorderStatus>('idle');
  const rideIdRef = useRef<string | null>(null);
  const trackerRef = useRef(createTracker());
  const segmentRef = useRef(0);
  const bufferRef = useRef<Sample[]>([]);
  const seqRef = useRef(0);
  const lastFlushRef = useRef(0);
  const flushChain = useRef<Promise<void>>(Promise.resolve());
  const clockRef = useRef<{ accumulatedMs: number; runningSince: number | null }>({ accumulatedMs: 0, runningSince: null });
  const subRef = useRef<Location.LocationSubscription | null>(null);
  const leftAtRef = useRef<number | null>(null);

  const setStatusBoth = (s: RecorderStatus) => {
    statusRef.current = s;
    setStatus(s);
  };

  const elapsedSec = useCallback(() => {
    const c = clockRef.current;
    return (c.accumulatedMs + (c.runningSince ? Date.now() - c.runningSince : 0)) / 1000;
  }, []);

  /** Write buffered samples + stats. Calls are queued so they never overlap. */
  const flush = useCallback(() => {
    const id = rideIdRef.current;
    if (!id) return flushChain.current;
    const batch = bufferRef.current;
    bufferRef.current = [];
    const firstSeq = seqRef.current;
    seqRef.current += batch.length;
    lastFlushRef.current = Date.now();
    const statsNow = trackerRef.current.stats;
    const elapsed = elapsedSec();
    flushChain.current = flushChain.current
      .then(async () => {
        await appendSamples(id, batch, firstSeq);
        await saveProgress(id, statsNow, elapsed);
      })
      .catch(() => {
        // Put the batch back so the next flush retries it.
        bufferRef.current = [...batch, ...bufferRef.current];
        seqRef.current = firstSeq;
      });
    return flushChain.current;
  }, [elapsedSec]);

  const onLocation = useCallback(
    (loc: Location.LocationObject) => {
      const c = loc.coords;
      const p = { lat: c.latitude, lng: c.longitude };
      setPosition(p);
      setAccuracy(c.accuracy);
      setLastFixAt(loc.timestamp);

      if (statusRef.current !== 'recording') return;

      const sample: Sample = {
        t: loc.timestamp,
        lat: c.latitude,
        lng: c.longitude,
        alt: c.altitude,
        speed: c.speed,
        accuracy: c.accuracy,
        altAccuracy: c.altitudeAccuracy,
        heading: c.heading,
        segment: segmentRef.current,
      };
      bufferRef.current.push(sample);

      const prevSegment = trackerRef.current.last?.segment;
      const r = addSample(trackerRef.current, sample);
      trackerRef.current = r.state;
      setStats(r.state.stats);
      if (r.kept) {
        const newPiece = prevSegment !== sample.segment;
        setSegments((segs) =>
          newPiece || segs.length === 0 ? [...segs, [p]] : [...segs.slice(0, -1), [...segs[segs.length - 1], p]],
        );
      }

      if (bufferRef.current.length >= FLUSH_EVERY_SAMPLES || Date.now() - lastFlushRef.current > FLUSH_EVERY_MS) {
        flush();
      }
    },
    [flush],
  );

  const startWatching = useCallback(async () => {
    if (subRef.current) return;
    subRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
      onLocation,
    );
  }, [onLocation]);

  /** Ask for location (only shows the iOS prompt the first time). */
  const requestPermission = useCallback(async () => {
    try {
      if (!(await Location.hasServicesEnabledAsync())) {
        setPermission('services-off');
        return;
      }
      const current = await Location.getForegroundPermissionsAsync();
      const res = current.granted || !current.canAskAgain ? current : await Location.requestForegroundPermissionsAsync();
      if (res.granted) {
        setPermission('granted');
        await startWatching();
      } else {
        setPermission('denied');
      }
    } catch {
      setPermission('denied');
    }
  }, [startWatching]);

  useEffect(() => {
    requestPermission();
    return () => {
      subRef.current?.remove();
      subRef.current = null;
    };
  }, [requestPermission]);

  // Save when the app leaves the screen, and notice GPS gaps in Expo Go.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        if (statusRef.current === 'recording' && leftAtRef.current == null) leftAtRef.current = Date.now();
        flush();
      } else if (state === 'active') {
        if (leftAtRef.current != null && statusRef.current === 'recording') {
          const gap = (Date.now() - leftAtRef.current) / 1000;
          if (gap > 5) setBackgroundGapSec(Math.round(gap));
        }
        leftAtRef.current = null;
        // Permission may have been changed in Settings meanwhile.
        if (!subRef.current) requestPermission();
      }
    });
    return () => sub.remove();
  }, [flush, requestPermission]);

  const reset = () => {
    rideIdRef.current = null;
    trackerRef.current = createTracker();
    segmentRef.current = 0;
    bufferRef.current = [];
    seqRef.current = 0;
    clockRef.current = { accumulatedMs: 0, runningSince: null };
    setRideId(null);
    setStats(trackerRef.current.stats);
    setSegments([]);
    setBackgroundGapSec(null);
    setStatusBoth('idle');
  };

  const start = useCallback(async () => {
    const now = Date.now();
    const id = await createRide({ title: defaultRideTitle(now), bike: mainBike, startedAt: now });
    rideIdRef.current = id;
    setRideId(id);
    trackerRef.current = createTracker();
    setStats(trackerRef.current.stats);
    setSegments([]);
    segmentRef.current = 0;
    seqRef.current = 0;
    bufferRef.current = [];
    lastFlushRef.current = now;
    clockRef.current = { accumulatedMs: 0, runningSince: now };
    setStatusBoth('recording');
  }, []);

  const pause = useCallback(() => {
    const c = clockRef.current;
    if (c.runningSince) clockRef.current = { accumulatedMs: c.accumulatedMs + Date.now() - c.runningSince, runningSince: null };
    setStatusBoth('paused');
    flush();
  }, [flush]);

  const resume = useCallback(() => {
    segmentRef.current += 1;
    clockRef.current = { ...clockRef.current, runningSince: Date.now() };
    setBackgroundGapSec(null);
    setStatusBoth('recording');
  }, []);

  /** Save the ride. Returns its id, or null if it was too short to keep. */
  const finish = useCallback(async (): Promise<{ id: string | null; tooShort: boolean }> => {
    const c = clockRef.current;
    if (c.runningSince) clockRef.current = { accumulatedMs: c.accumulatedMs + Date.now() - c.runningSince, runningSince: null };
    if (statusRef.current === 'recording') setStatusBoth('paused');
    await flush();
    const id = rideIdRef.current;
    if (!id) return { id: null, tooShort: true };
    const s = trackerRef.current.stats;
    if (s.distanceM < MIN_RIDE_M) return { id: null, tooShort: true };
    const { segments: segs } = replay(await loadSamples(id));
    await finishRide(id, s, elapsedSec(), thin(segs.flat()), Date.now());
    reset();
    return { id, tooShort: false };
  }, [elapsedSec, flush]);

  const discard = useCallback(async () => {
    await flushChain.current;
    const id = rideIdRef.current;
    if (id) await deleteRide(id).catch(() => {});
    reset();
  }, []);

  /** Continue a ride that was interrupted (app closed or crashed). */
  const recover = useCallback(async (row: RideRow) => {
    const samples = await loadSamples(row.id);
    const { state, segments: segs } = replay(samples);
    trackerRef.current = state;
    segmentRef.current = samples.length ? samples[samples.length - 1].segment + 1 : 0;
    seqRef.current = samples.length;
    bufferRef.current = [];
    clockRef.current = { accumulatedMs: row.elapsedSec * 1000, runningSince: null };
    rideIdRef.current = row.id;
    setRideId(row.id);
    setStats(state.stats);
    setSegments(segs);
    setStatusBoth('paused');
  }, []);

  return {
    permission,
    requestPermission,
    status,
    position,
    accuracy,
    lastFixAt,
    stats,
    segments,
    rideId,
    elapsedSec,
    backgroundGapSec,
    dismissBackgroundGap: () => setBackgroundGapSec(null),
    start,
    pause,
    resume,
    finish,
    discard,
    recover,
    getUnfinishedRide,
  };
}
