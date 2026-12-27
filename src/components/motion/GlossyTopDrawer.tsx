import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  FadeInUp,
  FadeOutUp,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, gradients, shadows } from "../../constants/theme";
import { triggerLightHaptic, triggerMediumHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_CURVES, MOTION_SPRINGS } from "../../motion/tokens";

export interface TopDrawerNotificationItem {
  id: string;
  title: string;
  subtitle: string;
  timeGroup: "new" | "earlier";
  icon: keyof typeof Ionicons.glyphMap;
  amountBadge?: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface GlossyTopDrawerProps {
  visible: boolean;
  onClose: () => void;
  items: TopDrawerNotificationItem[];
  onClearAll: () => void;
  onDismissItem?: (id: string) => void;
  onPressItem?: (id: string) => void;
  onOpenSettings?: () => void;
}

// Top slide-down glossy notification drawer with frosted blur backdrop, inline action pill,
// staggered "Clear all" cascade, and animated spring "All caught up" empty state (Video 00:05–00:08).
export function GlossyTopDrawer({
  visible,
  onClose,
  items,
  onClearAll,
  onDismissItem,
  onPressItem,
  onOpenSettings,
}: GlossyTopDrawerProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      playMotionSound("whoosh");
      progress.set(withSpring(1, MOTION_SPRINGS.sheet));
    } else {
      progress.set(withTiming(0, { duration: 180, easing: MOTION_CURVES.easeOut }));
    }
  }, [progress, visible]);

  const sheetAnimStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p,
      transform: [{ translateY: reducedMotion ? 0 : (1 - p) * -72 }],
    };
  });

  const newItems = items.filter((i) => i.timeGroup === "new");
  const earlierItems = items.filter((i) => i.timeGroup === "earlier");

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        {Platform.OS !== "web" ? (
          <BlurView intensity={28} tint="light" style={StyleSheet.absoluteFill} />
        ) : null}
        <Pressable style={styles.scrim} onPress={onClose} />

        <Animated.View
          layout={LinearTransition.springify().damping(20).stiffness(180)}
          style={[
            styles.drawerCard,
            { paddingTop: Math.max(insets.top + 12, 42) },
            sheetAnimStyle,
          ]}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <View style={styles.statusDotRow}>
                {newItems.length > 0 ? <View style={styles.bluePulseDot} /> : null}
                <Text style={styles.eyebrowText}>
                  {newItems.length > 0
                    ? `${newItems.length} new`
                    : "All caught up"}
                </Text>
              </View>
              <Text style={styles.headerTitle}>Notifications</Text>
            </View>

            <View style={styles.headerActions}>
              {onOpenSettings ? (
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    playMotionSound("tap");
                    onOpenSettings();
                  }}
                  style={styles.closeBtn}
                >
                  <Ionicons name="options-outline" size={17} color={colors.brand.royal} />
                </Pressable>
              ) : null}

              {items.length > 0 ? (
                <Pressable
                  onPress={() => {
                    triggerMediumHaptic();
                    playMotionSound("whoosh");
                    onClearAll();
                  }}
                  style={styles.clearAllBtn}
                >
                  <Text style={styles.clearAllText}>Clear all</Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  onClose();
                }}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={18} color={colors.brand.ink} />
              </Pressable>
            </View>
          </View>

          {/* Body */}
          {items.length === 0 ? (
            <Animated.View
              entering={FadeInUp.springify().damping(16)}
              style={styles.emptyState}
            >
              <Text style={styles.emptyTitle}>Nothing new</Text>
              <Text style={styles.emptySubtitle}>
                When a booking updates, an artisan arrives, or a payment settles, you&apos;ll see it here.
              </Text>
              <View style={styles.emptyIllustrationRow}>
                <LinearGradient
                  colors={[...gradients.glossyBlue]}
                  style={[styles.emptyOrb, { transform: [{ rotate: "-8deg" }] }]}
                >
                  <Ionicons name="checkmark-done" size={28} color="#FFFFFF" />
                </LinearGradient>
                <LinearGradient
                  colors={[...gradients.glossySky]}
                  style={[styles.emptyOrb, { marginLeft: -12, transform: [{ rotate: "8deg" }] }]}
                >
                  <Ionicons name="sparkles" size={26} color="#FFFFFF" />
                </LinearGradient>
              </View>
            </Animated.View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
            >
              {newItems.map((item, idx) => (
                <Animated.View
                  key={item.id}
                  entering={FadeInUp.delay(idx * 45).duration(240)}
                  exiting={FadeOutUp.delay(idx * 35).duration(180)}
                  layout={LinearTransition.springify()}
                  style={styles.rowCardNew}
                >
                  <View style={styles.rowIconWrap}>
                    <Ionicons name={item.icon} size={19} color={colors.brand.royal} />
                  </View>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      playMotionSound("tap");
                      onPressItem?.(item.id);
                    }}
                    style={styles.rowCopy}
                  >
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {item.subtitle}
                    </Text>
                  </Pressable>

                  {item.actionLabel ? (
                    <Pressable
                      onPress={() => {
                        triggerMediumHaptic();
                        item.onAction?.();
                        onDismissItem?.(item.id);
                      }}
                      style={styles.inlineCtaPill}
                    >
                      <Text style={styles.inlineCtaText}>{item.actionLabel}</Text>
                    </Pressable>
                  ) : item.amountBadge ? (
                    <Text style={styles.amountBadge}>{item.amountBadge}</Text>
                  ) : null}
                </Animated.View>
              ))}

              {earlierItems.length > 0 ? (
                <>
                  <Text style={styles.earlierLabel}>Earlier</Text>
                  {earlierItems.map((item, idx) => (
                    <Animated.View
                      key={item.id}
                      entering={FadeInUp.delay((newItems.length + idx) * 40).duration(220)}
                      exiting={FadeOutUp.delay(idx * 30).duration(180)}
                      layout={LinearTransition.springify()}
                      style={styles.rowCardEarlier}
                    >
                      <View style={styles.rowIconWrapMuted}>
                        <Ionicons name={item.icon} size={18} color={colors.brand.slate} />
                      </View>
                      <View style={styles.rowCopy}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      </View>
                      {item.amountBadge ? (
                        <Text style={styles.amountBadge}>{item.amountBadge}</Text>
                      ) : null}
                    </Animated.View>
                  ))}
                </>
              ) : null}
            </ScrollView>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-start",
  },
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(7, 26, 56, 0.24)",
  },
  drawerCard: {
    marginHorizontal: 10,
    marginTop: 6,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderRadius: 34,
    borderCurve: "continuous",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    paddingHorizontal: 20,
    paddingBottom: 22,
    maxHeight: "78%",
    ...shadows.raised,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  statusDotRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 2,
  },
  bluePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.brand.royal,
    marginRight: 6,
  },
  eyebrowText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  headerTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 24,
    color: colors.brand.ink,
    lineHeight: 30,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  clearAllBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
  },
  clearAllText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollArea: {
    maxHeight: 420,
  },
  scrollContent: {
    paddingBottom: 6,
  },
  rowCardNew: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 12,
    marginBottom: 10,
    ...shadows.card,
  },
  rowCardEarlier: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#EEF4FC",
  },
  rowIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  rowIconWrapMuted: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "#F2F7FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  rowCopy: {
    flex: 1,
    marginRight: 8,
  },
  rowTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
  rowSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  inlineCtaPill: {
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    ...shadows.blueGlow,
  },
  inlineCtaText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: "#FFFFFF",
  },
  amountBadge: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    color: colors.semantic.success,
  },
  earlierLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.muted,
    marginTop: 6,
    marginBottom: 6,
    marginLeft: 4,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 12,
  },
  emptyTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: colors.brand.ink,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 18,
  },
  emptyIllustrationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyOrb: {
    width: 66,
    height: 66,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    ...shadows.blueGlow,
  },
});
