import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { triggerSelectionHaptic } from "../motion/haptics";
import { playMotionSound } from "../motion/sounds";

const SAVED_ARTISANS_KEY = "skilled4u_saved_artisans";
const SAVED_JOBS_KEY = "skilled4u_saved_jobs";

let cachedArtisans: string[] = ["emeka-okafor", "aisha-yusuf", "tunde-bello"];
let cachedJobs: string[] = ["job-1"];
let hydrated = false;
const listeners = new Set<() => void>();

function notifyAll() {
  listeners.forEach((fn) => fn());
}

async function ensureHydrated() {
  if (hydrated) return;
  hydrated = true;
  try {
    const [aRaw, jRaw] = await Promise.all([
      AsyncStorage.getItem(SAVED_ARTISANS_KEY),
      AsyncStorage.getItem(SAVED_JOBS_KEY),
    ]);
    if (aRaw) {
      const parsed = JSON.parse(aRaw);
      if (Array.isArray(parsed)) cachedArtisans = parsed;
    }
    if (jRaw) {
      const parsed = JSON.parse(jRaw);
      if (Array.isArray(parsed)) cachedJobs = parsed;
    }
    notifyAll();
  } catch {
    // ignore storage errors
  }
}

export function useSavedItems() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const sub = () => setTick((t) => t + 1);
    listeners.add(sub);
    ensureHydrated();
    return () => {
      listeners.delete(sub);
    };
  }, []);

  const toggleSavedArtisan = useCallback((id: string) => {
    triggerSelectionHaptic();
    playMotionSound("pop");
    const exists = cachedArtisans.includes(id);
    cachedArtisans = exists
      ? cachedArtisans.filter((x) => x !== id)
      : [id, ...cachedArtisans];
    notifyAll();
    AsyncStorage.setItem(
      SAVED_ARTISANS_KEY,
      JSON.stringify(cachedArtisans)
    ).catch(() => {});
    return !exists;
  }, []);

  const toggleSavedJob = useCallback((id: string) => {
    triggerSelectionHaptic();
    playMotionSound("pop");
    const exists = cachedJobs.includes(id);
    cachedJobs = exists
      ? cachedJobs.filter((x) => x !== id)
      : [id, ...cachedJobs];
    notifyAll();
    AsyncStorage.setItem(SAVED_JOBS_KEY, JSON.stringify(cachedJobs)).catch(
      () => {}
    );
    return !exists;
  }, []);

  return {
    savedArtisanIds: cachedArtisans,
    savedJobIds: cachedJobs,
    isArtisanSaved: (id: string) => cachedArtisans.includes(id),
    isJobSaved: (id: string) => cachedJobs.includes(id),
    toggleSavedArtisan,
    toggleSavedJob,
  };
}
