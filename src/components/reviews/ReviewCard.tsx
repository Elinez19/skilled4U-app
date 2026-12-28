import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, shadows } from "@/constants/theme";
import { resolveMediaUrl } from "@/lib/apiClient";
import type { ApiReview } from "@/types/api";

interface ReviewCardProps {
  review: ApiReview;
  /** Shows the artisan's name instead of reviewer's name when viewing "My Reviews" */
  showArtisanHeader?: boolean;
  actionLabel?: string;
  actionIcon?: keyof typeof Ionicons.glyphMap;
  onActionPress?: (review: ApiReview) => void;
}

export function ReviewCard({
  review,
  showArtisanHeader = false,
  actionLabel,
  actionIcon,
  onActionPress,
}: ReviewCardProps) {
  const insets = useSafeAreaInsets();
  const [previewPhotoUri, setPreviewPhotoUri] = useState<string | null>(null);

  const resolvedPhotos = useMemo(() => {
    if (!Array.isArray(review.images)) return [];
    return review.images
      .map((u) => resolveMediaUrl(u))
      .filter((u): u is string => Boolean(u));
  }, [review.images]);

  const resolvedAvatar = useMemo(
    () => resolveMediaUrl(review.clientAvatar),
    [review.clientAvatar]
  );

  const displayName = showArtisanHeader
    ? review.artisanName
    : review.clientName || "Skilled4U Client";
  const initial = displayName.charAt(0).toUpperCase() || "S";
  const tags = Array.isArray(review.tags) ? review.tags : [];

  return (
    <View style={styles.card}>
      {/* Top Row: Avatar + Name + Meta + Star Badge */}
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-row items-center flex-1 mr-2">
          {!showArtisanHeader && resolvedAvatar ? (
            <Image
              source={{ uri: resolvedAvatar }}
              style={styles.avatarImg}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarInitial}>{initial}</Text>
            </View>
          )}

          <View className="flex-1 ml-2.5">
            <View className="flex-row items-center">
              <Text style={styles.authorName} numberOfLines={1}>
                {displayName}
              </Text>
              {review.status === "verified" && (
                <Ionicons
                  name="checkmark-circle"
                  size={13}
                  color={colors.brand.royal}
                  style={{ marginLeft: 4 }}
                />
              )}
              {review.isPublic === false && (
                <View style={styles.privatePill}>
                  <Text style={styles.privatePillText}>Private</Text>
                </View>
              )}
            </View>
            <Text style={styles.metaText} numberOfLines={1}>
              {review.serviceTitle} • {review.createdAt}
            </Text>
          </View>
        </View>

        <View style={styles.starBadge}>
          <Ionicons name="star" size={11} color="#FFFFFF" />
          <Text style={styles.starBadgeText}>
            {Number(review.rating).toFixed(1)}
          </Text>
        </View>
      </View>

      {/* Structured Compliment Tag Pills */}
      {tags.length > 0 && (
        <View className="flex-row flex-wrap gap-1.5 mb-2">
          {tags.map((tag) => (
            <View key={tag} style={styles.tagPill}>
              <Text style={styles.tagPillText}>{tag}</Text>
            </View>
          ))}
          {typeof review.tipAmount === "number" && review.tipAmount > 0 && (
            <View style={styles.tipPill}>
              <Ionicons name="gift-outline" size={11} color={colors.brand.royal} />
              <Text style={styles.tipPillText}>
                ₦{review.tipAmount.toLocaleString()} tip
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Review Comment */}
      {review.comment?.trim() ? (
        <Text style={styles.commentText}>{review.comment}</Text>
      ) : null}

      {/* Review Photos Row */}
      {resolvedPhotos.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.photosRow}
          style={{ marginTop: 10 }}
        >
          {resolvedPhotos.map((uri, idx) => (
            <Pressable
              key={`${uri}-${idx}`}
              onPress={() => setPreviewPhotoUri(uri)}
              style={styles.photoThumb}
            >
              <Image
                source={{ uri }}
                style={styles.photoImg}
                resizeMode="cover"
              />
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Artisan Reply Callout */}
      {review.artisanReply?.trim() ? (
        <View style={styles.replyBox}>
          <View className="flex-row items-center justify-between mb-1">
            <View className="flex-row items-center">
              <Ionicons
                name="return-down-forward"
                size={13}
                color={colors.brand.royal}
              />
              <Text style={styles.replyHeader}>
                Reply from {review.artisanName}
              </Text>
            </View>
            {review.artisanRepliedAt ? (
              <Text style={styles.replyDate}>{review.artisanRepliedAt}</Text>
            ) : null}
          </View>
          <Text style={styles.replyBody}>{review.artisanReply}</Text>
        </View>
      ) : null}

      {/* Optional Footer Action (Edit Review / Reply) */}
      {actionLabel && onActionPress ? (
        <View style={styles.actionRow}>
          <Pressable
            onPress={() => onActionPress(review)}
            style={styles.actionBtn}
          >
            {actionIcon ? (
              <Ionicons
                name={actionIcon}
                size={14}
                color={colors.brand.royal}
              />
            ) : null}
            <Text style={styles.actionBtnText}>{actionLabel}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Fullscreen Photo Preview Lightbox */}
      <Modal
        visible={Boolean(previewPhotoUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewPhotoUri(null)}
      >
        <View style={styles.lightboxBackdrop}>
          <Pressable
            onPress={() => setPreviewPhotoUri(null)}
            style={[
              styles.lightboxCloseBtn,
              { top: Math.max(insets.top + 12, 44) },
            ]}
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
          {previewPhotoUri ? (
            <Image
              source={{ uri: previewPhotoUri }}
              style={styles.lightboxImg}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(255,255,255,0.97)",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 14,
    ...shadows.card,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand.iceTint,
  },
  avatarInitial: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.royal,
  },
  authorName: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
    flexShrink: 1,
  },
  privatePill: {
    marginLeft: 6,
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  privatePillText: {
    fontFamily: "Poppins-Medium",
    fontSize: 9.5,
    color: colors.brand.slate,
  },
  metaText: {
    fontFamily: "Poppins-Regular",
    fontSize: 11,
    color: colors.brand.muted,
  },
  starBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 8.5,
    paddingVertical: 3.5,
    borderRadius: 999,
    gap: 3,
  },
  starBadgeText: {
    fontFamily: "Poppins-Bold",
    fontSize: 11,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  tagPill: {
    backgroundColor: colors.brand.iceTint,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  tagPillText: {
    fontFamily: "Poppins-Medium",
    fontSize: 10.5,
    color: colors.brand.royal,
  },
  tipPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#EEF6FF",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brand.iceBorderStrong,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  tipPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    color: colors.brand.royal,
  },
  commentText: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    lineHeight: 19.5,
    color: colors.brand.slate,
    marginTop: 2,
  },
  photosRow: {
    gap: 8,
    paddingRight: 4,
  },
  photoThumb: {
    width: 78,
    height: 78,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
  },
  photoImg: {
    width: "100%",
    height: "100%",
  },
  replyBox: {
    marginTop: 11,
    backgroundColor: "#F3F8FF",
    borderRadius: 15,
    borderLeftWidth: 3,
    borderLeftColor: colors.brand.royal,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  replyHeader: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.royal,
    marginLeft: 4,
  },
  replyDate: {
    fontFamily: "Poppins-Regular",
    fontSize: 10.5,
    color: colors.brand.muted,
  },
  replyBody: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.brand.ink,
  },
  actionRow: {
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: colors.brand.iceBorder,
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.brand.iceTint,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  actionBtnText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: "rgba(4, 15, 36, 0.94)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },
  lightboxCloseBtn: {
    position: "absolute",
    top: 52,
    right: 20,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  lightboxImg: {
    width: "100%",
    height: "75%",
    borderRadius: 16,
  },
});
