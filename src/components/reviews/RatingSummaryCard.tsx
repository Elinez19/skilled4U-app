import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, shadows } from "@/constants/theme";
import type { ApiReviewSummary } from "@/types/api";

interface RatingSummaryCardProps {
  summary: ApiReviewSummary | undefined;
  fallbackRating?: number;
  fallbackCount?: number;
}

const STAR_LEVELS: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];

export function RatingSummaryCard({
  summary,
  fallbackRating = 5.0,
  fallbackCount = 0,
}: RatingSummaryCardProps) {
  const totalReviews = summary?.totalReviews ?? fallbackCount;
  const averageRating =
    totalReviews > 0
      ? summary?.averageRating ?? fallbackRating
      : fallbackRating;
  const distribution = summary?.distribution ?? {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  };
  const wouldHireAgainPercent = summary?.wouldHireAgainPercent ?? null;
  const topTags = summary?.topTags ?? [];

  return (
    <View style={styles.card}>
      <View className="flex-row items-center">
        {/* Left: Big Average Score */}
        <View className="items-center pr-4" style={styles.scoreCol}>
          <Text style={styles.bigScore}>
            {totalReviews > 0 ? averageRating.toFixed(1) : "New"}
          </Text>
          <View className="flex-row items-center mt-1 mb-1">
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = totalReviews > 0 && star <= Math.round(averageRating);
              return (
                <Ionicons
                  key={star}
                  name={filled ? "star" : "star-outline"}
                  size={13}
                  color={
                    filled ? colors.brand.royal : colors.brand.iceBorderStrong
                  }
                  style={{ marginHorizontal: 1 }}
                />
              );
            })}
          </View>
          <Text style={styles.countLabel}>
            {totalReviews} {totalReviews === 1 ? "review" : "reviews"}
          </Text>
        </View>

        {/* Right: 5 -> 1 Distribution Bars */}
        <View className="flex-1 pl-4">
          {STAR_LEVELS.map((star) => {
            const count = distribution[star] ?? 0;
            const pct =
              totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
            return (
              <View
                key={star}
                className="flex-row items-center"
                style={styles.barRow}
              >
                <Text style={styles.barStarLabel}>{star}</Text>
                <Ionicons
                  name="star"
                  size={10}
                  color={colors.brand.royal}
                  style={{ marginRight: 6 }}
                />
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${Math.max(pct, count > 0 ? 6 : 0)}%` },
                    ]}
                  />
                </View>
                <Text style={styles.barCountText}>{count}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Bottom: Hire Again % & Top Compliment Tags */}
      {(wouldHireAgainPercent !== null || topTags.length > 0) && (
        <View style={styles.metaFooter}>
          {wouldHireAgainPercent !== null && (
            <View style={styles.hireAgainPill}>
              <Ionicons
                name="thumbs-up"
                size={12}
                color={colors.brand.royal}
              />
              <Text style={styles.hireAgainText}>
                {wouldHireAgainPercent}% would hire again
              </Text>
            </View>
          )}

          {topTags.length > 0 && (
            <View className="flex-row flex-wrap gap-1.5 mt-2">
              {topTags.slice(0, 4).map((item) => (
                <View key={item.tag} style={styles.topTagPill}>
                  <Text style={styles.topTagText}>
                    {item.tag} · {item.count}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(255,255,255,0.97)",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 16,
    marginBottom: 14,
    ...shadows.card,
  },
  scoreCol: {
    borderRightWidth: 1,
    borderRightColor: colors.brand.iceBorder,
    minWidth: 96,
  },
  bigScore: {
    fontFamily: "Poppins-Bold",
    fontSize: 32,
    lineHeight: 38,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  countLabel: {
    fontFamily: "Poppins-Medium",
    fontSize: 11,
    color: colors.brand.slate,
  },
  barRow: {
    marginVertical: 2.5,
  },
  barStarLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    color: colors.brand.ink,
    width: 12,
    textAlign: "right",
    marginRight: 3,
  },
  barTrack: {
    flex: 1,
    height: 7,
    borderRadius: 999,
    backgroundColor: colors.brand.iceTint,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.brand.royal,
  },
  barCountText: {
    fontFamily: "Poppins-Medium",
    fontSize: 10.5,
    color: colors.brand.muted,
    width: 24,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  metaFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.brand.iceBorder,
    marginTop: 12,
    paddingTop: 10,
  },
  hireAgainPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.brand.iceTint,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 5,
  },
  hireAgainText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.royal,
  },
  topTagPill: {
    backgroundColor: "#F6FAFF",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
  },
  topTagText: {
    fontFamily: "Poppins-Medium",
    fontSize: 11,
    color: colors.brand.ink,
  },
});
