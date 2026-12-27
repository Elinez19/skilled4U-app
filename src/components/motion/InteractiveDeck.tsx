import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  Image,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { colors, gradients, shadows } from "../../constants/theme";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_SPRINGS } from "../../motion/tokens";
import { DotMatrixGrid } from "./DotMatrixGrid";
import { RollingNumber } from "./RollingNumber";
import { SlideToConfirm } from "./SlideToConfirm";

export type DeckViewMode = "Slant" | "Wheel" | "Stack" | "Ring";

export interface DeckCardItem {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  amountLabel: string;
  statusLabel: string;
  progress: number; // 0..1
  progressHint: string;
  slideLabel: string;
  tone: "blue" | "sky" | "cobalt" | "midnight" | "ice";
  avatar?: ImageSourcePropType;
  icon: keyof typeof Ionicons.glyphMap;
}

interface InteractiveDeckProps {
  items: DeckCardItem[];
  mode: DeckViewMode;
  onModeChange?: (mode: DeckViewMode) => void;
  onCardPress?: (item: DeckCardItem) => void;
  onSlideConfirm: (item: DeckCardItem) => void;
  onNewActionPress?: () => void;
  newActionLabel?: string;
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const DECK_MODES: { mode: DeckViewMode; icon: keyof typeof Ionicons.glyphMap }[] = [
  { mode: "Slant", icon: "layers-outline" },
  { mode: "Wheel", icon: "disc-outline" },
  { mode: "Stack", icon: "albums-outline" },
  { mode: "Ring", icon: "aperture-outline" },
];

function getToneGradient(tone: DeckCardItem["tone"]): [string, string, ...string[]] {
  switch (tone) {
    case "blue":
      return [...gradients.glossyBlue];
    case "sky":
      return [...gradients.glossySky];
    case "cobalt":
    case "midnight":
      return [...gradients.glossyCobalt];
    case "ice":
      return [...gradients.glossyIce];
  }
}

export function DeckModeSwitcher({
  mode,
  onChange,
}: {
  mode: DeckViewMode;
  onChange: (next: DeckViewMode) => void;
}) {
  const cycle = () => {
    const idx = DECK_MODES.findIndex((m) => m.mode === mode);
    const next = DECK_MODES[(idx + 1) % DECK_MODES.length].mode;
    triggerSelectionHaptic();
    playMotionSound("whoosh");
    onChange(next);
  };

  const currentIcon =
    DECK_MODES.find((m) => m.mode === mode)?.icon ?? "layers-outline";

  return (
    <Pressable
      onPress={cycle}
      accessibilityRole="button"
      accessibilityLabel={`Switch view mode, current mode ${mode}`}
      style={styles.modeSwitcherPill}
    >
      <LinearGradient
        colors={[...gradients.glossyBlue]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.modeBadgeMini}
      >
        <Ionicons name={currentIcon} size={13} color="#FFFFFF" />
      </LinearGradient>
      <Text style={styles.modeSwitcherText}>{mode}</Text>
    </Pressable>
  );
}

// 3D Fanned Ring Card (Video 00:25–00:31)
function RingCard({
  item,
  index,
  activeIndexSV,
  total,
  onSelect,
  onSlideConfirm,
  onCardPress,
}: {
  item: DeckCardItem;
  index: number;
  activeIndexSV: { get: () => number };
  total: number;
  onSelect: () => void;
  onSlideConfirm: () => void;
  onCardPress?: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const isLight = item.tone === "ice";

  const animStyle = useAnimatedStyle(() => {
    const active = activeIndexSV.get();
    let delta = index - active;
    if (delta > total / 2) delta -= total;
    if (delta < -total / 2) delta += total;

    const absDelta = Math.abs(delta);
    const tx = reducedMotion ? 0 : delta * 76;
    const ty = reducedMotion ? 0 : absDelta * 18;
    const rotateDeg = reducedMotion ? 0 : delta * 9;
    const scale = Math.max(0.82, 1 - absDelta * 0.11);
    const opacity = absDelta > 2.2 ? 0 : Math.max(0.45, 1 - absDelta * 0.28);

    return {
      opacity,
      zIndex: Math.round(20 - absDelta * 5),
      transform: [
        { translateX: tx },
        { translateY: ty },
        { rotate: `${rotateDeg}deg` },
        { scale },
      ],
    };
  });

  const isFront = Math.round(activeIndexSV.get()) === index;

  return (
    <Animated.View style={[styles.ringCardWrap, animStyle]}>
      <Pressable
        onPress={() => {
          if (isFront) {
            onCardPress?.();
          } else {
            onSelect();
          }
        }}
        style={[
          styles.ringCard,
          { borderColor: isLight ? colors.brand.iceBorderStrong : "rgba(255,255,255,0.34)" },
        ]}
      >
        <LinearGradient
          colors={getToneGradient(item.tone)}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={["rgba(255,255,255,0.3)", "rgba(255,255,255,0)"]}
          style={styles.cardTopGloss}
          pointerEvents="none"
        />

        <View style={styles.ringHeader}>
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.cardTitle, { color: isLight ? colors.brand.ink : "#FFFFFF" }]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            <Text
              style={[
                styles.cardSub,
                { color: isLight ? colors.brand.slate : "rgba(235,245,255,0.86)" },
              ]}
              numberOfLines={1}
            >
              {item.progressHint}
            </Text>
          </View>
          <View
            style={[
              styles.statusPillSmall,
              {
                backgroundColor: isLight
                  ? colors.brand.iceTint
                  : "rgba(255,255,255,0.22)",
              },
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                { color: isLight ? colors.brand.royal : "#FFFFFF" },
              ]}
            >
              {item.statusLabel}
            </Text>
          </View>
        </View>

        <View style={styles.ringCenterVisual}>
          {item.avatar ? (
            <Image source={item.avatar} style={styles.ringAvatar} resizeMode="cover" />
          ) : (
            <View
              style={[
                styles.ringIconCircle,
                {
                  backgroundColor: isLight
                    ? "#FFFFFF"
                    : "rgba(255,255,255,0.2)",
                },
              ]}
            >
              <Ionicons
                name={item.icon}
                size={42}
                color={isLight ? colors.brand.royal : "#FFFFFF"}
              />
            </View>
          )}
        </View>

        <View style={styles.ringFooter}>
          <View style={styles.ringPriceRow}>
            <Text
              style={[
                styles.ringAmount,
                { color: isLight ? colors.brand.ink : "#FFFFFF" },
              ]}
            >
              {item.amountLabel}
            </Text>
            <Text
              style={[
                styles.ringMeta,
                { color: isLight ? colors.brand.slate : "rgba(230,242,255,0.85)" },
              ]}
              numberOfLines={1}
            >
              {item.subtitle}
            </Text>
          </View>

          {isFront ? (
            <SlideToConfirm
              label={item.slideLabel}
              variant={isLight ? "blue" : "glass"}
              onConfirm={onSlideConfirm}
              resetAfterConfirm
            />
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

// Signature 4-Mode Interactive Card Engine (Slant | Wheel | Stack | Ring)
// Faithfully recreates the card morphing interactions from the reference video (00:14–00:32).
export function InteractiveDeck({
  items,
  mode,
  onCardPress,
  onSlideConfirm,
  onNewActionPress,
  newActionLabel = "New booking",
}: InteractiveDeckProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexSV = useSharedValue(0);

  useEffect(() => {
    if (activeIndex >= items.length && items.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, items.length]);

  useEffect(() => {
    activeIndexSV.set(withSpring(activeIndex, MOTION_SPRINGS.orbital));
  }, [activeIndex, activeIndexSV]);

  if (items.length === 0) {
    return null;
  }

  const activeItem = items[activeIndex] ?? items[0];

  const selectIndex = (next: number) => {
    const bounded = (next + items.length) % items.length;
    triggerSelectionHaptic();
    playMotionSound("tick");
    setActiveIndex(bounded);
  };

  // Horizontal swipe for Ring mode
  const ringPan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .onEnd((e) => {
      "worklet";
      if (e.translationX < -32 || e.velocityX < -320) {
        scheduleOnRN(selectIndex, activeIndex + 1);
      } else if (e.translationX > 32 || e.velocityX > 320) {
        scheduleOnRN(selectIndex, activeIndex - 1);
      }
    });

  // Vertical swipe for Wheel mode
  const wheelPan = Gesture.Pan()
    .activeOffsetY([-12, 12])
    .onEnd((e) => {
      "worklet";
      if (e.translationY < -24 || e.velocityY < -280) {
        scheduleOnRN(selectIndex, activeIndex + 1);
      } else if (e.translationY > 24 || e.velocityY > 280) {
        scheduleOnRN(selectIndex, activeIndex - 1);
      }
    });

  // ==========================================================
  // MODE 1: WHEEL (3D Rotary Picker + RollingNumber + DotMatrixGrid)
  // ==========================================================
  if (mode === "Wheel") {
    return (
      <Animated.View entering={FadeIn.duration(220)} style={styles.wheelRoot}>
        {/* Top Metrics Bar: Rolling Price + 10x5 Glowing Blue Dot Matrix */}
        <View style={styles.wheelHeaderRow}>
          <View style={{ flex: 1 }}>
            <RollingNumber
              value={activeItem.amountLabel}
              fontSize={36}
              color={colors.brand.ink}
            />
            <Text style={styles.wheelProgressCaption}>
              {activeItem.progressHint} • {activeItem.statusLabel}
            </Text>
          </View>
          <DotMatrixGrid progress={activeItem.progress} />
        </View>

        {/* Tactile Rotary List Wheel */}
        <GestureDetector gesture={wheelPan}>
          <View style={styles.wheelStage}>
            {items.map((item, idx) => {
              const delta = idx - activeIndex;
              const isSelected = delta === 0;
              const absDelta = Math.abs(delta);
              if (absDelta > 2) return null;

              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    if (isSelected) {
                      triggerLightHaptic();
                      onCardPress?.(item);
                    } else {
                      selectIndex(idx);
                    }
                  }}
                  style={[
                    styles.wheelRow,
                    isSelected ? styles.wheelRowActive : styles.wheelRowIdle,
                    {
                      opacity: isSelected ? 1 : absDelta === 1 ? 0.62 : 0.28,
                      transform: [{ scale: isSelected ? 1 : absDelta === 1 ? 0.94 : 0.88 }],
                    },
                  ]}
                >
                  <View style={styles.wheelRowLeft}>
                    <View
                      style={[
                        styles.wheelIconPill,
                        {
                          backgroundColor: isSelected
                            ? colors.brand.iceTint
                            : "#F1F5F9",
                        },
                      ]}
                    >
                      <Ionicons
                        name={item.icon}
                        size={19}
                        color={isSelected ? colors.brand.royal : colors.brand.slate}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.wheelRowTitle,
                          { fontSize: isSelected ? 16 : 14 },
                        ]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      {isSelected ? (
                        <Text style={styles.wheelRowSub} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.wheelRowRight}>
                    <Text
                      style={[
                        styles.wheelRowPrice,
                        { color: isSelected ? colors.brand.royal : colors.brand.slate },
                      ]}
                    >
                      {item.amountLabel}
                    </Text>
                    {isSelected ? (
                      <Ionicons
                        name="arrow-forward"
                        size={16}
                        color={colors.brand.ink}
                        style={{ marginLeft: 6 }}
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </GestureDetector>

        {/* Bottom Slide-To-Confirm for Focused Wheel Item */}
        <SlideToConfirm
          label={activeItem.slideLabel}
          variant="blue"
          onConfirm={() => onSlideConfirm(activeItem)}
          resetAfterConfirm
          style={{ marginTop: 14 }}
        />
      </Animated.View>
    );
  }

  // ==========================================================
  // MODE 2: RING (3D Fanned Orbital Carousel)
  // ==========================================================
  if (mode === "Ring") {
    return (
      <Animated.View entering={FadeIn.duration(220)} style={styles.ringRoot}>
        <GestureDetector gesture={ringPan}>
          <View style={styles.ringStage}>
            {items.map((item, idx) => (
              <RingCard
                key={item.id}
                item={item}
                index={idx}
                activeIndexSV={activeIndexSV}
                total={items.length}
                onSelect={() => selectIndex(idx)}
                onSlideConfirm={() => onSlideConfirm(item)}
                onCardPress={() => onCardPress?.(item)}
              />
            ))}
          </View>
        </GestureDetector>

        {/* Ring Indicator Dots + Quick New Action */}
        <View style={styles.ringControlsRow}>
          <View style={styles.dotsRow}>
            {items.map((item, idx) => (
              <Pressable
                key={item.id}
                onPress={() => selectIndex(idx)}
                style={[
                  styles.ringDot,
                  idx === activeIndex && styles.ringDotActive,
                ]}
              />
            ))}
          </View>

          {onNewActionPress ? (
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onNewActionPress();
              }}
              style={styles.newMiniPill}
            >
              <Ionicons name="add" size={16} color={colors.brand.ink} />
              <Text style={styles.newMiniText}>{newActionLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      </Animated.View>
    );
  }

  // ==========================================================
  // MODE 3 & 4: SLANT & STACK (Accordion Cards with Glossy Gradients)
  // ==========================================================
  const isSlant = mode === "Slant";

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.deckColumn}>
      {items.map((item, idx) => {
        const isExpanded = idx === activeIndex;
        const isLight = item.tone === "ice";
        const slantTransform = isSlant
          ? [{ skewY: isExpanded ? "-1.4deg" : "-2.4deg" }]
          : [];

        return (
          <Animated.View
            key={item.id}
            layout={LinearTransition.springify().damping(18).stiffness(160)}
            style={[
              styles.deckCardOuter,
              {
                marginTop: idx === 0 ? 0 : isSlant ? -14 : -10,
                zIndex: isExpanded ? 15 : idx + 1,
                transform: slantTransform,
              },
            ]}
          >
            <Pressable
              onPress={() => {
                if (isExpanded) {
                  triggerLightHaptic();
                  onCardPress?.(item);
                } else {
                  selectIndex(idx);
                }
              }}
              style={[
                styles.deckCard,
                {
                  borderColor: isLight
                    ? colors.brand.iceBorderStrong
                    : "rgba(255,255,255,0.34)",
                },
                isExpanded ? shadows.blueGlow : shadows.card,
              ]}
            >
              <LinearGradient
                colors={getToneGradient(item.tone)}
                start={{ x: 0.08, y: 0 }}
                end={{ x: 0.95, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <LinearGradient
                colors={["rgba(255,255,255,0.28)", "rgba(255,255,255,0)"]}
                pointerEvents="none"
                style={styles.cardTopGloss}
              />

              {isExpanded ? (
                <View style={styles.expandedBody}>
                  <View style={styles.expandedTopRow}>
                    <View style={{ flex: 1, paddingRight: 12 }}>
                      <View
                        style={[
                          styles.statusPillSmall,
                          {
                            alignSelf: "flex-start",
                            marginBottom: 8,
                            backgroundColor: isLight
                              ? colors.brand.iceTint
                              : "rgba(255,255,255,0.22)",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            { color: isLight ? colors.brand.royal : "#FFFFFF" },
                          ]}
                        >
                          {item.statusLabel}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.expandedTitle,
                          { color: isLight ? colors.brand.ink : "#FFFFFF" },
                        ]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={[
                          styles.expandedSub,
                          {
                            color: isLight
                              ? colors.brand.slate
                              : "rgba(232,244,255,0.88)",
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.subtitle} • {item.meta}
                      </Text>
                    </View>

                    {item.avatar ? (
                      <Image
                        source={item.avatar}
                        style={styles.expandedAvatar}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.expandedIconBubble,
                          {
                            backgroundColor: isLight
                              ? "#FFFFFF"
                              : "rgba(255,255,255,0.2)",
                          },
                        ]}
                      >
                        <Ionicons
                          name={item.icon}
                          size={28}
                          color={isLight ? colors.brand.royal : "#FFFFFF"}
                        />
                      </View>
                    )}
                  </View>

                  <View style={styles.expandedMetricRow}>
                    <Text
                      style={[
                        styles.expandedAmount,
                        { color: isLight ? colors.brand.ink : "#FFFFFF" },
                      ]}
                    >
                      {item.amountLabel}
                    </Text>
                    <Text
                      style={[
                        styles.expandedHint,
                        {
                          color: isLight
                            ? colors.brand.royal
                            : "rgba(255,255,255,0.85)",
                        },
                      ]}
                    >
                      {item.progressHint}
                    </Text>
                  </View>

                  <SlideToConfirm
                    label={item.slideLabel}
                    variant={isLight ? "blue" : "glass"}
                    onConfirm={() => onSlideConfirm(item)}
                    resetAfterConfirm
                  />
                </View>
              ) : (
                <View style={styles.collapsedBar}>
                  <View style={styles.collapsedLeft}>
                    <View
                      style={[
                        styles.collapsedIconWrap,
                        {
                          backgroundColor: isLight
                            ? colors.brand.iceTint
                            : "rgba(255,255,255,0.22)",
                        },
                      ]}
                    >
                      <Ionicons
                        name={item.icon}
                        size={17}
                        color={isLight ? colors.brand.royal : "#FFFFFF"}
                      />
                    </View>
                    <Text
                      style={[
                        styles.collapsedTitle,
                        { color: isLight ? colors.brand.ink : "#FFFFFF" },
                      ]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.collapsedAmount,
                      { color: isLight ? colors.brand.royal : "#FFFFFF" },
                    ]}
                  >
                    {item.amountLabel}
                  </Text>
                </View>
              )}
            </Pressable>
          </Animated.View>
        );
      })}

      {/* "+ New Booking / Quote" bottom pill strip (Video 00:14, 00:23) */}
      {onNewActionPress ? (
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            onNewActionPress();
          }}
          style={styles.newActionFooter}
        >
          <View style={styles.newActionPlus}>
            <Ionicons name="add" size={16} color="#FFFFFF" />
          </View>
          <Text style={styles.newActionText}>{newActionLabel}</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  modeSwitcherPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingVertical: 5,
    paddingLeft: 6,
    paddingRight: 12,
    ...shadows.card,
  },
  modeBadgeMini: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  modeSwitcherText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  deckColumn: {
    width: "100%",
    paddingTop: 6,
  },
  deckCardOuter: {
    width: "100%",
  },
  deckCard: {
    borderRadius: 28,
    borderCurve: "continuous",
    overflow: "hidden",
    borderWidth: 1.5,
  },
  cardTopGloss: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "45%",
  },
  expandedBody: {
    padding: 20,
    paddingBottom: 18,
  },
  expandedTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  expandedTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 20,
    lineHeight: 26,
  },
  expandedSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    marginTop: 2,
  },
  expandedAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2.5,
    borderColor: "rgba(255,255,255,0.85)",
  },
  expandedIconBubble: {
    width: 56,
    height: 56,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  expandedMetricRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  expandedAmount: {
    fontFamily: "Poppins-Bold",
    fontSize: 28,
    lineHeight: 34,
  },
  expandedHint: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
  },
  collapsedBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 16,
    paddingBottom: 22,
  },
  collapsedLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
  },
  collapsedIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  collapsedTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 15,
    flex: 1,
  },
  collapsedAmount: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
  },
  newActionFooter: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 16,
    paddingVertical: 14,
    ...shadows.card,
  },
  newActionPlus: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.brand.royal,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  newActionText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 14.5,
    color: colors.brand.ink,
  },
  // Wheel Mode
  wheelRoot: {
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 18,
    ...shadows.card,
  },
  wheelHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  wheelProgressCaption: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.slate,
    marginTop: 2,
  },
  wheelStage: {
    gap: 8,
    paddingVertical: 4,
  },
  wheelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  wheelRowActive: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: colors.brand.royal,
    ...shadows.card,
  },
  wheelRowIdle: {
    backgroundColor: "rgba(237, 245, 255, 0.55)",
    borderWidth: 1,
    borderColor: "transparent",
  },
  wheelRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  wheelIconPill: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  wheelRowTitle: {
    fontFamily: "Poppins-SemiBold",
    color: colors.brand.ink,
  },
  wheelRowSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  wheelRowRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  wheelRowPrice: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
  },
  // Ring Mode
  ringRoot: {
    width: "100%",
    alignItems: "center",
  },
  ringStage: {
    width: "100%",
    height: 332,
    alignItems: "center",
    justifyContent: "center",
  },
  ringCardWrap: {
    position: "absolute",
    width: Math.min(SCREEN_WIDTH - 86, 286),
    height: 306,
  },
  ringCard: {
    flex: 1,
    borderRadius: 30,
    borderCurve: "continuous",
    overflow: "hidden",
    borderWidth: 1.5,
    padding: 18,
    justifyContent: "space-between",
    ...shadows.raised,
  },
  ringHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 17,
  },
  cardSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    marginTop: 2,
  },
  statusPillSmall: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
  },
  ringCenterVisual: {
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 6,
  },
  ringAvatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.88)",
  },
  ringIconCircle: {
    width: 88,
    height: 88,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  ringFooter: {
    gap: 10,
  },
  ringPriceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  ringAmount: {
    fontFamily: "Poppins-Bold",
    fontSize: 24,
  },
  ringMeta: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    maxWidth: "52%",
  },
  ringControlsRow: {
    marginTop: 10,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 6,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  ringDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.brand.iceBorderStrong,
  },
  ringDotActive: {
    width: 22,
    backgroundColor: colors.brand.royal,
  },
  newMiniPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    ...shadows.card,
  },
  newMiniText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.ink,
    marginLeft: 4,
  },
});
