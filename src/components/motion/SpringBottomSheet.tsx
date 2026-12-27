import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import React, { useEffect } from "react";
import {
  DimensionValue,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { colors, shadows } from "../../constants/theme";
import { triggerLightHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_CURVES, MOTION_SPRINGS } from "../../motion/tokens";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

export interface SpringBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxHeight?: DimensionValue;
  children: React.ReactNode;
  headerRight?: React.ReactNode;
  scrollable?: boolean;
  showHandle?: boolean;
  contentContainerClassName?: string;
}

// Gesture-driven glossy bottom sheet with frosted blur backdrop and velocity-aware drag dismissal.
export function SpringBottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  maxHeight = "88%",
  children,
  headerRight,
  scrollable = false,
  showHandle = true,
  contentContainerClassName = "",
}: SpringBottomSheetProps) {
  const reducedMotion = useReducedMotion();
  const translateY = useSharedValue(SCREEN_HEIGHT * 0.45);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      playMotionSound("whoosh");
      translateY.set(reducedMotion ? 0 : SCREEN_HEIGHT * 0.35);
      translateY.set(withSpring(0, MOTION_SPRINGS.sheet));
      backdropOpacity.set(
        withTiming(1, { duration: 220, easing: MOTION_CURVES.easeOut })
      );
    } else {
      backdropOpacity.set(0);
    }
  }, [backdropOpacity, reducedMotion, translateY, visible]);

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
        // Gentle rubber-band resistance when dragging upward
        translateY.set(e.translationY * 0.16);
      }
    })
    .onEnd((e) => {
      "worklet";
      if (e.translationY > 110 || e.velocityY > 720) {
        translateY.set(
          withTiming(SCREEN_HEIGHT * 0.5, {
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
            <BlurView intensity={24} tint="light" style={StyleSheet.absoluteFill} />
          ) : null}
          <Pressable style={styles.scrim} onPress={dismiss} />
        </Animated.View>

        <Animated.View
          style={[styles.sheetCard, { maxHeight }, sheetStyle]}
          className={contentContainerClassName}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.keyboardAvoid}
          >
            {/* Draggable handle + header area */}
            <GestureDetector gesture={pan}>
              <View>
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
                        <Text style={styles.subtitleText} numberOfLines={1}>
                          {subtitle}
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.headerRightRow}>
                      {headerRight}
                      <Pressable
                        onPress={dismiss}
                        hitSlop={8}
                        style={styles.closeBtn}
                      >
                        <Ionicons name="close" size={18} color={colors.brand.ink} />
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            </GestureDetector>

            {scrollable ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
              >
                {children}
              </ScrollView>
            ) : (
              <View style={styles.fixedContent}>{children}</View>
            )}
          </KeyboardAvoidingView>
        </Animated.View>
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
    backgroundColor: "rgba(6, 19, 40, 0.34)",
  },
  sheetCard: {
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.98)",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderCurve: "continuous",
    borderTopWidth: 1.5,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.brand.iceBorder,
    overflow: "hidden",
    ...shadows.raised,
  },
  keyboardAvoid: {
    width: "100%",
  },
  handleWrap: {
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 6,
  },
  handlePill: {
    width: 46,
    height: 5,
    borderRadius: 999,
    backgroundColor: colors.brand.iceBorderStrong,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#EEF5FF",
  },
  headerTextCol: {
    flex: 1,
    marginRight: 12,
  },
  titleText: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    color: colors.brand.ink,
  },
  subtitleText: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginTop: 1,
  },
  headerRightRow: {
    flexDirection: "row",
    alignItems: "center",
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
    marginLeft: 8,
  },
  scrollView: {
    flexGrow: 0,
    width: "100%",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 34,
  },
  fixedContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 28,
  },
});
