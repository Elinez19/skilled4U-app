import { Ionicons } from "@expo/vector-icons";
import { LinearGradient as ExpoLinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Dimensions, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { colors, gradients, shadows } from "../../constants/theme";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_CURVES, MOTION_DURATION, MOTION_SPRINGS } from "../../motion/tokens";

const { width: WINDOW_WIDTH } = Dimensions.get("window");

interface TabRoute {
  key: string;
  name: string;
  params?: object;
}

interface FloatingGlassTabBarProps {
  state: {
    index: number;
    routes: TabRoute[];
  };
  descriptors: Record<
    string,
    {
      options: {
        title?: string;
        tabBarLabel?: string | ((props: any) => React.ReactNode);
      };
    }
  >;
  navigation?: {
    emit: (event: any) => any;
    navigate: (name: string, params?: object) => void;
  };
  emitter?: {
    emit: (event: any) => any;
  };
  navigateToTab?: (routeKey: string) => void;
  onCenterPress?: () => void;
  centerIcon?: keyof typeof Ionicons.glyphMap;
  centerLabel?: string;
  centerIndicatorActive?: boolean;
  unreadChatCount?: number;
}

const VISIBLE_TAB_ORDER = ["index", "jobs", "support", "account"] as const;

const TAB_META: Record<
  string,
  {
    label: string;
    active: keyof typeof Ionicons.glyphMap;
    idle: keyof typeof Ionicons.glyphMap;
  }
> = {
  index: { label: "Home", active: "home", idle: "home-outline" },
  jobs: { label: "Bookings", active: "compass", idle: "compass-outline" },
  support: {
    label: "Chats",
    active: "chatbubble-ellipses",
    idle: "chatbubble-ellipses-outline",
  },
  account: { label: "Profile", active: "person", idle: "person-outline" },
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Sculpted Curved Glossy Blue-White Wave Bottom Tab Bar modeled directly on Reference Image 1 & 2,
// featuring 2 flanking tabs on each side and an elevated center glossy blue action orb.
export function FloatingGlassTabBar({
  state,
  navigation,
  emitter,
  navigateToTab,
  onCenterPress,
  centerIcon = "scan-outline",
  centerLabel = "Instant Pro Dispatch",
  centerIndicatorActive = false,
  unreadChatCount = 0,
}: FloatingGlassTabBarProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [barWidth, setBarWidth] = useState(WINDOW_WIDTH);
  const orbScale = useSharedValue(1);

  const orbAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: orbScale.get() }],
  }));

  const bottomPad = Math.max(insets.bottom, 8);
  const barHeight = 76 + bottomPad;
  const w = Math.max(barWidth, 320);
  const cx = w / 2;

  // Smooth glossy double-crest concave wave path (matches Reference Image 1 wave profile)
  const wavePath = `
    M 0 24
    Q ${w * 0.14} 2, ${w * 0.28} 12
    C ${w * 0.37} 18, ${cx - 46} 34, ${cx} 34
    C ${cx + 46} 34, ${w * 0.63} 18, ${w * 0.72} 12
    Q ${w * 0.86} 2, ${w} 24
    L ${w} ${barHeight}
    L 0 ${barHeight}
    Z
  `;

  const topCrestStroke = `
    M 0 24
    Q ${w * 0.14} 2, ${w * 0.28} 12
    C ${w * 0.37} 18, ${cx - 46} 34, ${cx} 34
    C ${cx + 46} 34, ${w * 0.63} 18, ${w * 0.72} 12
    Q ${w * 0.86} 2, ${w} 24
  `;

  const visibleRoutes = VISIBLE_TAB_ORDER.map((name) =>
    state.routes.find((r) => r.name === name)
  ).filter((r): r is TabRoute => Boolean(r));

  const leftRoutes = visibleRoutes.slice(0, 2);
  const rightRoutes = visibleRoutes.slice(2, 4);
  const activeRouteName = state.routes[state.index]?.name;

  const renderTabButton = (route: TabRoute) => {
    const isFocused = activeRouteName === route.name;
    const meta = TAB_META[route.name] ?? {
      label: route.name,
      active: "ellipse",
      idle: "ellipse-outline",
    };

    const handlePress = () => {
      const event = (emitter ?? navigation)?.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });
      if (!isFocused && !event?.defaultPrevented) {
        triggerSelectionHaptic();
        playMotionSound("tick");
        if (navigateToTab) {
          navigateToTab(route.key);
        } else {
          navigation?.navigate(route.name, route.params);
        }
      }
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={isFocused ? { selected: true } : {}}
        accessibilityLabel={meta.label}
        onPress={handlePress}
        style={styles.tabBtn}
      >
        <View style={styles.tabIconWrap}>
          <Ionicons
            name={isFocused ? meta.active : meta.idle}
            size={21}
            color={isFocused ? colors.brand.royal : colors.brand.muted}
          />
          {route.name === "support" && unreadChatCount > 0 ? (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>
                {unreadChatCount > 99 ? "99+" : unreadChatCount}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[
            styles.tabLabel,
            {
              color: isFocused ? colors.brand.royal : colors.brand.muted,
              fontFamily: isFocused ? "Poppins-SemiBold" : "Poppins-Medium",
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {meta.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      pointerEvents="box-none"
      onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      style={[styles.wrapper, { height: barHeight }]}
    >
      {/* Sculpted Glossy Icy-Blue Wave SVG */}
      <Svg
        width={w}
        height={barHeight}
        style={styles.svgBackdrop}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="waveGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#D7EAFF" stopOpacity="0.97" />
            <Stop offset="48%" stopColor="#EFF6FF" stopOpacity="0.98" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Path d={wavePath} fill="url(#waveGrad)" />
        <Path
          d={topCrestStroke}
          fill="none"
          stroke="rgba(255, 255, 255, 0.95)"
          strokeWidth={2}
        />
      </Svg>

      {/* Center Elevated Glossy Blue Action Orb */}
      <View pointerEvents="box-none" style={styles.centerOrbAnchor}>
        <View style={styles.orbOuterHalo}>
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel={centerLabel}
            onPressIn={() => {
              if (!reducedMotion) {
                orbScale.set(
                  withTiming(0.92, {
                    duration: MOTION_DURATION.press,
                    easing: MOTION_CURVES.easeOut,
                  })
                );
              }
            }}
            onPressOut={() => {
              orbScale.set(withSpring(1, MOTION_SPRINGS.bouncy));
            }}
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("pop");
              onCenterPress?.();
            }}
            style={[styles.centerOrbBtn, orbAnimStyle]}
          >
            <ExpoLinearGradient
              colors={[...gradients.glossyBlue]}
              start={{ x: 0.15, y: 0 }}
              end={{ x: 0.85, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View pointerEvents="none" style={styles.orbSpecular} />
            <Ionicons name={centerIcon} size={24} color="#FFFFFF" />
          </AnimatedPressable>
          {centerIndicatorActive ? (
            <View pointerEvents="none" style={styles.orbLiveBadge}>
              <View style={styles.orbLiveDot} />
            </View>
          ) : null}
        </View>
      </View>

      {/* 4 Flanking Tabs (2 Left, Gap for Center Orb, 2 Right) */}
      <View style={[styles.tabsRow, { paddingBottom: bottomPad }]}>
        <View style={styles.sideGroup}>{leftRoutes.map(renderTabButton)}</View>
        <View style={styles.centerSpacer} />
        <View style={styles.sideGroup}>{rightRoutes.map(renderTabButton)}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    ...shadows.floatingBar,
  },
  svgBackdrop: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  centerOrbAnchor: {
    position: "absolute",
    top: -10,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 10,
  },
  orbOuterHalo: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "rgba(215, 234, 255, 0.72)",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.92)",
    alignItems: "center",
    justifyContent: "center",
    ...shadows.blueGlow,
  },
  centerOrbBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.52)",
  },
  orbSpecular: {
    position: "absolute",
    top: 2,
    left: 10,
    right: 10,
    height: 20,
    borderRadius: 99,
    backgroundColor: "rgba(255, 255, 255, 0.28)",
  },
  orbLiveBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
  },
  orbLiveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.brand.skyLight,
  },
  tabsRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingTop: 18,
  },
  sideGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  centerSpacer: {
    width: 78,
  },
  tabBtn: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  tabIconWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadge: {
    position: "absolute",
    top: -5,
    right: -11,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: colors.brand.royal,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadgeText: {
    fontFamily: "Poppins-Bold",
    fontSize: 9,
    color: "#FFFFFF",
    includeFontPadding: false,
  },
  tabLabel: {
    fontSize: 10.5,
    marginTop: 2,
    includeFontPadding: false,
  },
});
