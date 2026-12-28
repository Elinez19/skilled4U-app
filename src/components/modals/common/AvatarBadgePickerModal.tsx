import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  Image,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { images } from "../../../constants/images";
import { colors, gradients, shadows } from "../../../constants/theme";
import { triggerSelectionHaptic } from "../../../motion/haptics";
import { playMotionSound } from "../../../motion/sounds";
import { MOTION_SPRINGS } from "../../../motion/tokens";
import { GlossyButton } from "../../motion/GlossyButton";
import { SpringBottomSheet } from "../../motion/SpringBottomSheet";

export interface AvatarBadgeOption {
  id: string;
  label: string;
  image?: ImageSourcePropType;
  icon?: keyof typeof Ionicons.glyphMap;
  gradient: readonly [string, string, ...string[]];
}

export const AVATAR_BADGE_OPTIONS: AvatarBadgeOption[] = [
  { id: "emeka", label: "Pro Emeka", image: images.artisanEmeka, gradient: gradients.glossyBlue },
  { id: "aisha", label: "Pro Aisha", image: images.artisanAisha, gradient: gradients.glossyBlue },
  { id: "tunde", label: "Pro Tunde", image: images.artisanTunde, gradient: gradients.glossyBlue },
  { id: "shield", label: "Verified", icon: "shield-checkmark", gradient: gradients.glossyBlue },
  { id: "flash", label: "Express", icon: "flash", gradient: gradients.glossyBlue },
  { id: "star", label: "Top Rated", icon: "star", gradient: gradients.glossyBlue },
  { id: "wrench", label: "Craft Pro", icon: "construct", gradient: gradients.glossyBlue },
  { id: "home", label: "Home VIP", icon: "home", gradient: gradients.glossyBlue },
  { id: "diamond", label: "Elite", icon: "diamond", gradient: gradients.glossyBlue },
  { id: "heart", label: "Trusted", icon: "heart", gradient: gradients.glossyBlue },
];

interface AvatarBadgePickerModalProps {
  visible: boolean;
  selectedId: string;
  onClose: () => void;
  onConfirm: (option: AvatarBadgeOption) => void;
}

export function AvatarBadgePickerModal({
  visible,
  selectedId,
  onClose,
  onConfirm,
}: AvatarBadgePickerModalProps) {
  const reducedMotion = useReducedMotion();
  const [draftId, setDraftId] = useState(selectedId);

  const previewScale = useSharedValue(1);
  const previewRotate = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setDraftId(selectedId);
    }
  }, [selectedId, visible]);

  const selectedOption =
    AVATAR_BADGE_OPTIONS.find((item) => item.id === draftId) ??
    AVATAR_BADGE_OPTIONS[0];

  const handleSelect = (id: string) => {
    setDraftId(id);
    triggerSelectionHaptic();
    playMotionSound("pop");
    if (!reducedMotion) {
      previewScale.set(
        withSequence(
          withTiming(0.86, { duration: 90 }),
          withSpring(1.06, MOTION_SPRINGS.bouncy),
          withSpring(1, MOTION_SPRINGS.snappy)
        )
      );
      previewRotate.set(
        withSequence(
          withTiming(-6, { duration: 85 }),
          withSpring(5, MOTION_SPRINGS.bouncy),
          withSpring(0, MOTION_SPRINGS.snappy)
        )
      );
    }
  };

  const previewStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: previewScale.get() },
      { rotate: `${previewRotate.get()}deg` },
    ],
  }));

  return (
    <SpringBottomSheet
      visible={visible}
      onClose={onClose}
      title="Pick Your Badge"
      subtitle="Change your Skilled4U avatar anytime"
      maxHeight="82%"
      footer={
        <GlossyButton
          title="Use This Badge"
          variant="blue"
          rightIcon="checkmark"
          onPress={() => {
            onConfirm(selectedOption);
            onClose();
          }}
        />
      }
    >
      {/* Live Bouncing Hero Preview */}
      <View style={styles.previewStage}>
        <Animated.View style={[styles.previewBadge, previewStyle]}>
          <LinearGradient
            colors={[...selectedOption.gradient]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {selectedOption.image ? (
            <Image
              source={selectedOption.image}
              style={styles.previewImage}
              resizeMode="cover"
            />
          ) : (
            <Ionicons
              name={selectedOption.icon ?? "sparkles"}
              size={48}
              color="#FFFFFF"
            />
          )}
        </Animated.View>
        <View style={styles.previewTag}>
          <Text style={styles.previewTagText}>{selectedOption.label}</Text>
        </View>
      </View>

      {/* 2x5 Selectable Grid */}
      <View style={styles.grid}>
        {AVATAR_BADGE_OPTIONS.map((opt) => {
          const isSelected = opt.id === draftId;
          return (
            <Pressable
              key={opt.id}
              onPress={() => handleSelect(opt.id)}
              style={[
                styles.gridCell,
                isSelected ? styles.gridCellActive : styles.gridCellIdle,
              ]}
            >
              <View style={styles.cellCircle}>
                <LinearGradient
                  colors={[...opt.gradient]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                {opt.image ? (
                  <Image
                    source={opt.image}
                    style={styles.cellImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons
                    name={opt.icon ?? "sparkles"}
                    size={21}
                    color="#FFFFFF"
                  />
                )}
              </View>
              {isSelected ? (
                <View style={styles.checkCorner}>
                  <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </SpringBottomSheet>
  );
}

const styles = StyleSheet.create({
  previewStage: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    marginTop: 4,
  },
  previewBadge: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 3.5,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    ...shadows.blueGlow,
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  previewTag: {
    marginTop: 10,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
  },
  previewTagText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  gridCell: {
    width: "18.5%",
    aspectRatio: 1,
    borderRadius: 20,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  gridCellActive: {
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1.5,
    borderColor: colors.brand.royal,
  },
  gridCellIdle: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
  },
  cellCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  cellImage: {
    width: "100%",
    height: "100%",
  },
  checkCorner: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.brand.royal,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
});
