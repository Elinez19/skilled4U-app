import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import type { AudioPlayer } from "expo-audio/build/AudioModule.types";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";

export type MotionSoundName =
  | "tap"
  | "tick"
  | "pop"
  | "whoosh"
  | "confirm"
  | "celebrate";

const STORAGE_KEY = "skilled4u_motion_sounds_enabled";

const SOUND_SOURCES: Record<MotionSoundName, number> = {
  tap: require("../../assets/sounds/tap.wav"),
  tick: require("../../assets/sounds/tick.wav"),
  pop: require("../../assets/sounds/pop.wav"),
  whoosh: require("../../assets/sounds/whoosh.wav"),
  confirm: require("../../assets/sounds/confirm.wav"),
  celebrate: require("../../assets/sounds/celebrate.wav"),
};

const SOUND_VOLUMES: Record<MotionSoundName, number> = {
  tap: 0.28,
  tick: 0.22,
  pop: 0.34,
  whoosh: 0.26,
  confirm: 0.4,
  celebrate: 0.44,
};

let isInitialized = false;
let soundsEnabled = true;
const players: Partial<Record<MotionSoundName, AudioPlayer>> = {};
const listeners = new Set<(enabled: boolean) => void>();

export async function initMotionSounds() {
  if (isInitialized) return;
  isInitialized = true;

  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      soundsEnabled = saved === "true";
      listeners.forEach((fn) => fn(soundsEnabled));
    }
  } catch {
    // ignore storage errors
  }

  if (Platform.OS === "web") return;

  try {
    await setAudioModeAsync({
      playsInSilentMode: false,
      shouldPlayInBackground: false,
      interruptionMode: "mixWithOthers",
    });

    (Object.keys(SOUND_SOURCES) as MotionSoundName[]).forEach((name) => {
      try {
        const player = createAudioPlayer(SOUND_SOURCES[name]);
        player.volume = SOUND_VOLUMES[name];
        players[name] = player;
      } catch {
        // ignore individual load failures
      }
    });
  } catch {
    // degrade gracefully if native audio isn't ready
  }
}

export function playMotionSound(name: MotionSoundName) {
  if (!soundsEnabled || Platform.OS === "web") return;

  if (!isInitialized) {
    initMotionSounds().catch(() => {});
    return;
  }

  const player = players[name];
  if (!player) return;

  try {
    player.volume = SOUND_VOLUMES[name];
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // fail silently if audio device is busy
  }
}

export function getMotionSoundsEnabled(): boolean {
  return soundsEnabled;
}

export async function setMotionSoundsEnabled(enabled: boolean) {
  soundsEnabled = enabled;
  listeners.forEach((fn) => fn(enabled));
  try {
    await AsyncStorage.setItem(STORAGE_KEY, String(enabled));
  } catch {
    // ignore storage errors
  }
  if (enabled) {
    playMotionSound("pop");
  }
}

export function useMotionSounds() {
  const [enabled, setEnabled] = useState(soundsEnabled);

  useEffect(() => {
    listeners.add(setEnabled);
    setEnabled(soundsEnabled);
    return () => {
      listeners.delete(setEnabled);
    };
  }, []);

  const toggle = useCallback(() => {
    setMotionSoundsEnabled(!soundsEnabled);
  }, []);

  return { enabled, setEnabled: setMotionSoundsEnabled, toggle };
}
