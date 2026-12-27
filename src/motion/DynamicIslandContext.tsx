import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, ImageSourcePropType, Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, gradients, shadows } from "../constants/theme";
import { triggerLightHaptic, triggerSuccessHaptic } from "./haptics";
import { playMotionSound } from "./sounds";
import { MOTION_CURVES, MOTION_SPRINGS } from "./tokens";

export type IslandTone = "info" | "loading" | "success" | "reward" | "warning";

export interface DynamicIslandPayload {
  title: string;
  subtitle?: string;
  badgeText?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  avatar?: ImageSourcePropType;
  tone?: IslandTone;
  durationMs?: number; // 0 = stays open until updated or dismissed
}

interface DynamicIslandContextValue {
  showIsland: (payload: DynamicIslandPayload) => void;
  hideIsland: () => void;
}

const DynamicIslandContext = createContext<DynamicIslandContextValue>({
  showIsland: () => {},
  hideIsland: () => {},
});

export function useDynamicIsland() {
  return useContext(DynamicIslandContext);
}

export function DynamicIslandProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [payload, setPayload] = useState<DynamicIslandPayload | null>(null);
  const [visible, setVisible] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const progress = useSharedValue(0);
  const pulse = useSharedValue(1);

  const clearTimer = () => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  const hideIsland = useCallback(() => {
    clearTimer();
    progress.set(
      withTiming(0, { duration: 220, easing: MOTION_CURVES.easeOut })
    );
    setTimeout(() => {
      setVisible(false);
    }, 230);
  }, [progress]);

  const showIsland = useCallback(
    (next: DynamicIslandPayload) => {
      clearTimer();
      setPayload(next);
      setVisible(true);

      if (next.tone === "reward") {
        triggerSuccessHaptic();
        playMotionSound("celebrate");
      } else if (next.tone === "success") {
        triggerSuccessHaptic();
        playMotionSound("confirm");
      } else {
        triggerLightHaptic();
        playMotionSound("pop");
      }

      progress.set(withSpring(1, MOTION_SPRINGS.island));
      pulse.set(0.95);
      pulse.set(withSpring(1, MOTION_SPRINGS.bouncy));

      const duration = next.durationMs ?? (next.tone === "loading" ? 0 : 2800);
      if (duration > 0) {
        hideTimerRef.current = setTimeout(() => {
          hideIsland();
        }, duration);
      }
    },
    [hideIsland, progress, pulse]
  );

  useEffect(() => {
    return () => clearTimer();
  }, []);

  const animatedContainerStyle = useAnimatedStyle(() => {
    const p = progress.get();
    const s = pulse.get();
    return {
      opacity: p,
      transform: [
        { translateY: reducedMotion ? 0 : (1 - p) * -42 },
        { scale: reducedMotion ? 1 : (0.86 + p * 0.14) * s },
      ],
    };
  });

  const tone = payload?.tone ?? "info";
  const badgeColor =
    tone === "success" || tone === "reward" ? "#FFFFFF" : "#DCEBFF";

  const iconName: keyof typeof Ionicons.glyphMap =
    payload?.icon ??
    (tone === "success"
      ? "checkmark-circle"
      : tone === "reward"
        ? "sparkles"
        : tone === "warning"
          ? "alert-circle"
          : "notifications");

  const topOffset = Math.max(insets.top + 6, Platform.OS === "ios" ? 48 : 28);

  return (
    <DynamicIslandContext.Provider value={{ showIsland, hideIsland }}>
      {children}
      {visible && payload ? (
        <View
          pointerEvents="none"
          style={[styles.overlayWrapper, { top: topOffset }]}
        >
          <Animated.View style={[styles.islandPill, animatedContainerStyle]}>
            <LinearGradient
              colors={[...gradients.glossyCobalt]}
              start={{ x: 0.08, y: 0 }}
              end={{ x: 0.92, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            {/* Specular glossy top rim */}
            <View style={styles.specularRim} />

            {/* Leading visual: avatar, spinner, or icon */}
            <View style={styles.leadingWrap}>
              {tone === "loading" ? (
                <View style={styles.iconCircleBlue}>
                  <ActivityIndicator size="small" color="#60A5FA" />
                </View>
              ) : payload.avatar ? (
                <Image source={payload.avatar} style={styles.avatar} resizeMode="cover" />
              ) : (
                <View style={styles.iconCircleBlue}>
                  <Ionicons name={iconName} size={18} color={badgeColor} />
                </View>
              )}
            </View>

            {/* Copy */}
            <View style={styles.textCol}>
              <Text style={styles.titleText} numberOfLines={1}>
                {payload.title}
              </Text>
              {payload.subtitle ? (
                <Text style={styles.subtitleText} numberOfLines={1}>
                  {payload.subtitle}
                </Text>
              ) : null}
            </View>

            {/* Trailing pill value (e.g. "+₦15,000") */}
            {payload.badgeText ? (
              <Text style={[styles.badgeText, { color: badgeColor }]}>
                {payload.badgeText}
              </Text>
            ) : null}
          </Animated.View>
        </View>
      ) : null}
    </DynamicIslandContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlayWrapper: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: "center",
  },
  islandPill: {
    minWidth: 230,
    maxWidth: "96%",
    backgroundColor: colors.brand.royal,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.42)",
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    ...shadows.blueGlow,
  },
  specularRim: {
    position: "absolute",
    top: 0,
    left: 24,
    right: 24,
    height: 1.5,
    backgroundColor: "rgba(255, 255, 255, 0.28)",
    borderRadius: 99,
  },
  leadingWrap: {
    marginRight: 10,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.45)",
  },
  iconCircleBlue: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(22, 100, 246, 0.24)",
    alignItems: "center",
    justifyContent: "center",
  },
  textCol: {
    flexShrink: 1,
    marginRight: 8,
  },
  titleText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: "#FFFFFF",
    lineHeight: 17,
  },
  subtitleText: {
    fontFamily: "Poppins-Regular",
    fontSize: 11,
    color: "rgba(219, 234, 254, 0.8)",
    lineHeight: 14,
  },
  badgeText: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    marginLeft: 4,
  },
});
