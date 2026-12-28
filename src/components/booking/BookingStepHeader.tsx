import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { colors, gradients, shadows } from "../../constants/theme";
import { triggerLightHaptic } from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import { MOTION_SPRINGS } from "../../motion/tokens";

interface BookingStepHeaderProps {
  step: 1 | 2 | 3;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  showBack?: boolean;
  rightElement?: React.ReactNode;
}

const STEP_LABELS = ["Details", "Summary", "Confirmed"];

export function BookingStepHeader({
  step,
  title,
  subtitle,
  onBack,
  showBack = true,
  rightElement,
}: BookingStepHeaderProps) {
  const progress = useSharedValue(step / 3);

  useEffect(() => {
    progress.set(withSpring(step / 3, MOTION_SPRINGS.snappy));
  }, [progress, step]);

  const barFillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.get() * 100)}%`,
  }));

  return (
    <View style={styles.root}>
      <View style={styles.topRow}>
        {showBack && onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("tap");
              onBack();
            }}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
          </Pressable>
        ) : (
          <View style={styles.backSpacer} />
        )}

        <View style={styles.titleCenter}>
          <Text style={styles.stepPillText}>
            STEP {step} OF 3 • {STEP_LABELS[step - 1].toUpperCase()}
          </Text>
          <Text style={styles.titleText} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitleText} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={styles.rightSlot}>{rightElement}</View>
      </View>

      {/* Smooth Animated Glossy Step Track */}
      <View style={styles.trackShell}>
        <Animated.View style={[styles.trackFill, barFillStyle]}>
          <LinearGradient
            colors={[...gradients.glossyBlue]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>

      <View style={styles.labelsRow}>
        {STEP_LABELS.map((lbl, idx) => {
          const stepNum = idx + 1;
          const active = stepNum === step;
          const done = stepNum < step;
          return (
            <View key={lbl} style={styles.labelItem}>
              <View
                style={[
                  styles.dot,
                  (active || done) && styles.dotActive,
                ]}
              >
                {done ? (
                  <Ionicons name="checkmark" size={9} color="#FFFFFF" />
                ) : null}
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  (active || done) && styles.stepLabelActive,
                ]}
              >
                {lbl}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 14,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  backSpacer: {
    width: 42,
    height: 42,
  },
  titleCenter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 10,
  },
  stepPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    letterSpacing: 0.9,
    color: colors.brand.royal,
  },
  titleText: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: colors.brand.ink,
    marginTop: 1,
  },
  subtitleText: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  rightSlot: {
    width: 42,
    alignItems: "flex-end",
  },
  trackShell: {
    height: 5,
    width: "100%",
    borderRadius: 99,
    backgroundColor: "rgba(22, 100, 246, 0.12)",
    overflow: "hidden",
  },
  trackFill: {
    height: "100%",
    borderRadius: 99,
    overflow: "hidden",
  },
  labelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
    paddingHorizontal: 2,
  },
  labelItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "rgba(22, 100, 246, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  dotActive: {
    backgroundColor: colors.brand.royal,
  },
  stepLabel: {
    fontFamily: "Poppins-Medium",
    fontSize: 11.5,
    color: colors.brand.muted,
  },
  stepLabelActive: {
    fontFamily: "Poppins-SemiBold",
    color: colors.brand.ink,
  },
});
