import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import {
  DimensionValue,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { colors, shadows } from "../../constants/theme";
import { triggerLightHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_CURVES, MOTION_SPRINGS } from "../../motion/tokens";

export interface SpringBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxHeight?: DimensionValue;
  children: React.ReactNode;
  footer?: React.ReactNode;
  headerRight?: React.ReactNode;
  scrollable?: boolean;
  showHandle?: boolean;
  contentContainerClassName?: string;
}

// Gesture-driven glossy Blue & White bottom sheet with frosted blur backdrop,
// safe-area-aware scrolling body, and an always-visible pinned bottom CTA footer.
export function SpringBottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  maxHeight = "88%",
  children,
  footer,
  headerRight,
  scrollable = true,
  showHandle = true,
  contentContainerClassName = "",
}: SpringBottomSheetProps) {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const translateY = useSharedValue(windowHeight * 0.45);
  const backdropOpacity = useSharedValue(0);

  // Resolve percentage or pixel maxHeight while always leaving clean clearance below status bar
  const resolvedMaxHeight = (() => {
    const safeCap = Math.max(windowHeight - insets.top - 24, 320);
    if (typeof maxHeight === "number") {
      return Math.min(maxHeight, safeCap);
    }
    if (typeof maxHeight === "string" && maxHeight.endsWith("%")) {
      const pct = parseFloat(maxHeight) / 100;
      if (!Number.isNaN(pct)) {
        return Math.min(windowHeight * pct, safeCap);
      }
    }
    return Math.min(windowHeight * 0.88, safeCap);
  })();

  useEffect(() => {
    if (visible) {
      playMotionSound("whoosh");
      translateY.set(reducedMotion ? 0 : windowHeight * 0.35);
      translateY.set(withSpring(0, MOTION_SPRINGS.sheet));
      backdropOpacity.set(
        withTiming(1, { duration: 220, easing: MOTION_CURVES.easeOut })
      );
    } else {
      backdropOpacity.set(0);
    }
  }, [backdropOpacity, reducedMotion, translateY, visible, windowHeight]);

  const dismiss = () => {
    triggerLightHaptic();
    playMotionSound("tap");
    onClose();
  };

  const pan = Gesture.Pan()
    .activeOffsetY([-8, 8])
    .onUpdate((e) => {
      "worklet";
      if (e.translationY > 0) {
        translateY.set(e.translationY);
      } else {
        translateY.set(e.translationY * 0.14);
      }
    })
    .onEnd((e) => {
      "worklet";
      if (e.translationY > 105 || e.velocityY > 700) {
        translateY.set(
          withTiming(windowHeight * 0.55, {
            duration: 200,
            easing: MOTION_CURVES.easeOut,
          })
        );
        scheduleOnRN(dismiss);
      } else {
        translateY.set(
          withSpring(0, { ...MOTION_SPRINGS.sheet, velocity: e.velocityY })
        );
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: reducedMotion ? 0 : translateY.get() }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity:
      backdropOpacity.get() *
      interpolate(translateY.get(), [0, 260], [1, 0.3], "clamp"),
  }));

  const bottomSafePad = Math.max(insets.bottom + 14, 24);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[styles.backdropLayer, backdropStyle]}>
          {Platform.OS !== "web" ? (
            <BlurView intensity={28} tint="light" style={StyleSheet.absoluteFill} />
          ) : null}
          <Pressable style={styles.scrim} onPress={dismiss} />
        </Animated.View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.keyboardWrapper}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              styles.sheetCard,
              { maxHeight: resolvedMaxHeight },
              sheetStyle,
            ]}
            className={contentContainerClassName}
          >
            {/* Subtle glossy white-to-ice surface wash */}
            <LinearGradient
              colors={["#FFFFFF", "#FAFCFF", "#F5F9FF"]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
            />

            {/* Top luminous glass rim highlight */}
            <View pointerEvents="none" style={styles.topRimHighlight} />

            {/* Draggable handle + header area */}
            <GestureDetector gesture={pan}>
              <View style={styles.headerContainer}>
                {showHandle ? (
                  <View style={styles.handleWrap}>
                    <View style={styles.handlePill} />
                  </View>
                ) : null}

                {title || headerRight ? (
                  <View style={styles.headerRow}>
                    <View style={styles.headerTextCol}>
                      {title ? (
                        <Text style={styles.titleText} numberOfLines={1}>
                          {title}
                        </Text>
                      ) : null}
                      {subtitle ? (
                        <Text style={styles.subtitleText} numberOfLines={2}>
                          {subtitle}
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.headerRightRow}>
                      {headerRight}
                      <Pressable
                        onPress={dismiss}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel="Close"
                        style={styles.closeBtn}
                      >
                        <Ionicons
                          name="close"
                          size={18}
                          color={colors.brand.ink}
                        />
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            </GestureDetector>

            {/* Body (always flex-bounded so it never pushes the footer off-screen) */}
            {scrollable ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                bounces
                nestedScrollEnabled
                style={styles.scrollView}
                contentContainerStyle={[
                  styles.scrollContent,
                  { paddingBottom: footer ? 20 : bottomSafePad },
                ]}
                keyboardShouldPersistTaps="handled"
              >
                {children}
              </ScrollView>
            ) : (
              <View
                style={[
                  styles.fixedContent,
                  { paddingBottom: footer ? 16 : bottomSafePad },
                ]}
              >
                {children}
              </View>
            )}

            {/* Pinned Translucent Glass Footer Dock — CTA is NEVER cut off */}
            {footer ? (
              <View
                style={[styles.footerDock, { paddingBottom: bottomSafePad }]}
              >
                {footer}
              </View>
            ) : null}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdropLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(10, 37, 88, 0.30)",
  },
  keyboardWrapper: {
    width: "100%",
    justifyContent: "flex-end",
    maxHeight: "100%",
  },
  sheetCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderCurve: "continuous",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: "rgba(22, 100, 246, 0.14)",
    overflow: "hidden",
    flexShrink: 1,
    ...shadows.raised,
  },
  topRimHighlight: {
    position: "absolute",
    top: 1,
    left: 36,
    right: 36,
    height: 1.5,
    borderRadius: 99,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    zIndex: 5,
  },
  headerContainer: {
    flexShrink: 0,
  },
  handleWrap: {
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 6,
  },
  handlePill: {
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(22, 100, 246, 0.22)",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(22, 100, 246, 0.08)",
  },
  headerTextCol: {
    flex: 1,
    marginRight: 12,
  },
  titleText: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    lineHeight: 25,
    color: colors.brand.ink,
  },
  subtitleText: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.brand.slate,
    marginTop: 2,
  },
  headerRightRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  scrollView: {
    flexGrow: 0,
    flexShrink: 1,
    width: "100%",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  fixedContent: {
    flexShrink: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  footerDock: {
    flexShrink: 0,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderTopWidth: 1,
    borderTopColor: "rgba(22, 100, 246, 0.09)",
    paddingHorizontal: 20,
    paddingTop: 14,
  },
});
