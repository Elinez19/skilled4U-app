import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, shadows } from "../../../constants/theme";
import { Artisan } from "../../../data/artisans";
import { GlossyButton } from "../../motion/GlossyButton";
import { BaseBottomSheet } from "../common/BaseBottomSheet";

interface ArtisanQuickViewModalProps {
  visible: boolean;
  artisan: Artisan | null;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
  onClose: () => void;
  onBookNow: (artisan: Artisan) => void;
  onSendMessage?: (artisan: Artisan) => void;
}

export function ArtisanQuickViewModal({
  visible,
  artisan,
  isFavorite = false,
  onToggleFavorite,
  onClose,
  onBookNow,
  onSendMessage,
}: ArtisanQuickViewModalProps) {
  if (!artisan) return null;

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title={artisan.name}
      subtitle={`${artisan.trade} • ★ ${artisan.rating} (${artisan.reviews} reviews)`}
      maxHeight="90%"
      headerRight={
        onToggleFavorite ? (
          <Pressable
            onPress={() => onToggleFavorite(artisan.id)}
            hitSlop={8}
            style={styles.favBtn}
          >
            <Ionicons
              name={isFavorite ? "heart" : "heart-outline"}
              size={18}
              color={colors.brand.royal}
            />
          </Pressable>
        ) : undefined
      }
      footer={
        <View style={styles.footerRow}>
          {onSendMessage ? (
            <Pressable
              onPress={() => onSendMessage(artisan)}
              style={styles.chatCircleBtn}
            >
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={22}
                color={colors.brand.royal}
              />
            </Pressable>
          ) : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <GlossyButton
              title="Book Appointment"
              rightBadge={artisan.hourlyRate}
              variant="blue"
              size="md"
              rightIcon="arrow-forward"
              onPress={() => onBookNow(artisan)}
            />
          </View>
        </View>
      }
    >
      {/* Portrait Hero */}
      <View style={styles.heroWrap}>
        <Image
          source={artisan.avatarSource}
          style={styles.heroImg}
          resizeMode="cover"
        />
        <View style={styles.verifiedBadge}>
          <Ionicons
            name="shield-checkmark"
            size={14}
            color={colors.brand.royal}
          />
          <Text style={styles.verifiedText}>Verified Pro</Text>
        </View>
      </View>

      {/* Rate & Distance Row */}
      <View style={styles.metaRow}>
        <View style={styles.metaPill}>
          <Ionicons
            name="location-outline"
            size={14}
            color={colors.brand.royal}
          />
          <Text style={styles.metaText}>{artisan.distance} away</Text>
        </View>
        <Text style={styles.rateText}>
          {artisan.hourlyRate}
          <Text style={styles.rateUnit}> / job</Text>
        </Text>
      </View>

      {/* Trust Pills */}
      <View style={styles.badgeWrap}>
        {["Verified ID", "Background Checked", "Payment Insured"].map((b) => (
          <View key={b} style={styles.trustPill}>
            <Ionicons
              name="checkmark-circle"
              size={13}
              color={colors.brand.royal}
            />
            <Text style={styles.trustText}>{b}</Text>
          </View>
        ))}
      </View>

      {/* About */}
      <Text style={styles.sectionLabel}>About</Text>
      <Text style={styles.aboutText}>{artisan.about}</Text>

      {/* Skills */}
      <View style={styles.skillWrap}>
        {artisan.skills.map((skill) => (
          <View key={skill} style={styles.skillPill}>
            <Text style={styles.skillText}>{skill}</Text>
          </View>
        ))}
      </View>

      {/* Recent Work */}
      {artisan.recentWork && artisan.recentWork.length > 0 ? (
        <>
          <Text style={styles.sectionLabel}>Recent Work</Text>
          <View style={styles.workRow}>
            {artisan.recentWork.slice(0, 3).map((workImg, idx) => (
              <View key={idx} style={styles.workThumb}>
                <Image
                  source={workImg}
                  style={styles.workImg}
                  resizeMode="cover"
                />
              </View>
            ))}
          </View>
        </>
      ) : null}
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  favBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
  },
  heroWrap: {
    width: "100%",
    height: 204,
    borderRadius: 26,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.brand.iceTint,
    marginBottom: 14,
    position: "relative",
  },
  heroImg: {
    width: "100%",
    height: "100%",
  },
  verifiedBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "rgba(255,255,255,0.95)",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    ...shadows.card,
  },
  verifiedText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.ink,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 5,
  },
  metaText: {
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  rateText: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    color: colors.brand.royal,
    fontVariant: ["tabular-nums"],
  },
  rateUnit: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  badgeWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 16,
  },
  trustPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 5,
  },
  trustText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.ink,
  },
  sectionLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 14.5,
    color: colors.brand.ink,
    marginBottom: 6,
  },
  aboutText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    lineHeight: 20,
    color: colors.brand.slate,
    marginBottom: 14,
  },
  skillWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  skillPill: {
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
  },
  skillText: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.royal,
  },
  workRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  workThumb: {
    width: "31.5%",
    height: 92,
    borderRadius: 18,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
  },
  workImg: {
    width: "100%",
    height: "100%",
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  chatCircleBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStrokeStrong,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
});
