import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { colors, shadows } from "../../../constants/theme";
import { ArtisanJobRequest } from "../../../data/artisans";
import { GlossyButton } from "../../motion/GlossyButton";
import { BaseBottomSheet } from "../common/BaseBottomSheet";

interface JobLeadDetailsModalProps {
  visible: boolean;
  job: ArtisanJobRequest | null;
  onClose: () => void;
  onAcceptJob: (job: ArtisanJobRequest) => void;
  onRequestCustomQuote: (job: ArtisanJobRequest) => void;
  isApplied?: boolean;
}

export function JobLeadDetailsModal({
  visible,
  job,
  onClose,
  onAcceptJob,
  onRequestCustomQuote,
  isApplied = false,
}: JobLeadDetailsModalProps) {
  if (!job) return null;

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="Job Details"
      subtitle={job.serviceType}
      maxHeight="90%"
      footer={
        <View style={styles.footerRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <GlossyButton
              title="Custom Quote"
              variant="whiteBlue"
              size="md"
              onPress={() => onRequestCustomQuote(job)}
            />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <GlossyButton
              title={isApplied ? "Applied ✓" : "Accept Job"}
              variant="blue"
              size="md"
              rightIcon={isApplied ? undefined : "checkmark"}
              onPress={() => onAcceptJob(job)}
            />
          </View>
        </View>
      }
    >
      {/* Problem Image Preview */}
      <View style={styles.heroBox}>
        <Image
          source={job.detailImage || job.image}
          style={styles.heroImg}
          resizeMode="cover"
        />
      </View>

      {/* Title & Budget */}
      <View style={styles.titleRow}>
        <Text style={styles.titleText}>{job.title}</Text>
        <Text style={styles.budgetText}>{job.budget}</Text>
      </View>

      {/* Location & Posted Time */}
      <View style={styles.metaRow}>
        <View style={styles.metaLeft}>
          <Ionicons name="location" size={15} color={colors.brand.royal} />
          <Text style={styles.metaDistance}>{job.distance} away</Text>
        </View>
        <Text style={styles.metaPosted}>Posted {job.postedAgo}</Text>
      </View>

      {/* Client Profile Snippet */}
      <View style={styles.clientCard}>
        <View style={styles.clientLeft}>
          <Image
            source={job.client.avatar}
            style={styles.clientAvatar}
            resizeMode="cover"
          />
          <View style={{ flex: 1, marginLeft: 11 }}>
            <Text style={styles.clientName} numberOfLines={1}>
              {job.client.name}
            </Text>
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={13} color={colors.brand.royal} />
              <Text style={styles.ratingVal}>{job.client.rating}</Text>
              <Text style={styles.ratingCount}>
                ({job.client.reviews} reviews)
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.verifiedPill}>
          <Text style={styles.verifiedText}>Verified Client</Text>
        </View>
      </View>

      {/* Description */}
      <Text style={styles.sectionLabel}>Issue Description</Text>
      <Text style={styles.descText}>{job.description}</Text>

      {/* Requirements */}
      <Text style={styles.sectionLabel}>Client Requirements</Text>
      <View style={styles.reqList}>
        {job.requirements.map((req, idx) => (
          <View key={idx} style={styles.reqRow}>
            <Ionicons
              name="checkmark-circle"
              size={17}
              color={colors.brand.royal}
              style={{ marginTop: 1, marginRight: 8 }}
            />
            <Text style={styles.reqText}>{req}</Text>
          </View>
        ))}
      </View>
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  heroBox: {
    width: "100%",
    height: 176,
    borderRadius: 24,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    marginBottom: 14,
  },
  heroImg: {
    width: "100%",
    height: "100%",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  titleText: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: colors.brand.ink,
    flex: 1,
    marginRight: 10,
  },
  budgetText: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: colors.brand.royal,
    fontVariant: ["tabular-nums"],
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.brand.glassStroke,
  },
  metaLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  metaDistance: {
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginLeft: 4,
  },
  metaPosted: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.muted,
  },
  clientCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 13,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...shadows.card,
  },
  clientLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  clientAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brand.iceTint,
  },
  clientName: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 1,
  },
  ratingVal: {
    fontFamily: "Poppins-Bold",
    fontSize: 12,
    color: colors.brand.ink,
    marginLeft: 4,
  },
  ratingCount: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.muted,
    marginLeft: 4,
  },
  verifiedPill: {
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
  },
  verifiedText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.royal,
  },
  sectionLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 14,
    color: colors.brand.ink,
    marginBottom: 7,
  },
  descText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    lineHeight: 20,
    color: colors.brand.slate,
    marginBottom: 16,
  },
  reqList: {
    gap: 8,
  },
  reqRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  reqText: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.brand.ink,
    flex: 1,
  },
  footerRow: {
    flexDirection: "row",
    gap: 10,
  },
});
