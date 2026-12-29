import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import {
  CelebrationBurst,
  GlossyBackdrop,
  GlossyButton,
  GlossyCard,
  GlossyCheckbox,
  GlossyInput,
  GlossySelectDropdown,
} from "../../components/motion";
import { images } from "../../constants/images";
import { colors, shadows } from "../../constants/theme";
import { useMarketplace } from "../../context/MarketplaceContext";
import {
  useBookingReview,
  useUploadReviewPhotoMutation,
} from "../../hooks/useReviews";
import { resolveMediaUrl } from "../../lib/apiClient";
import { useDynamicIsland } from "../../motion/DynamicIslandContext";
import {
  triggerLightHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "../../motion/haptics";
import { playMotionSound } from "../../motion/sounds";
import type { WouldHireAgainOption } from "../../types/api";

const MAX_REVIEW_PHOTOS = 4;

const COMPLIMENT_CHECKS = [
  { id: "Punctual", label: "Arrived on time", sub: "Matched estimated arrival window" },
  { id: "Neat Work", label: "Clean & neat workmanship", sub: "Left workspace tidy after finishing" },
  { id: "Very Polite", label: "Courteous & professional", sub: "Clear, respectful communication" },
  { id: "Professional Tools", label: "Came with proper tools", sub: "Well-prepared for the job" },
  { id: "Fair Price", label: "Transparent & fair pricing", sub: "No surprise add-ons" },
];

const HIRE_AGAIN_OPTIONS = [
  {
    id: "definitely",
    label: "Definitely — Add to my favorites",
    subtitle: "Prioritize this artisan for future jobs",
    icon: "heart-outline" as const,
  },
  {
    id: "probably",
    label: "Yes, would hire again",
    subtitle: "Satisfied with the overall quality",
    icon: "thumbs-up-outline" as const,
  },
  {
    id: "maybe",
    label: "Maybe for smaller tasks",
    subtitle: "Good experience with minor room to improve",
    icon: "help-circle-outline" as const,
  },
  {
    id: "no",
    label: "No, would prefer another pro",
    subtitle: "Helps us keep quality standards high",
    icon: "close-circle-outline" as const,
  },
];

export default function RateServiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showIsland } = useDynamicIsland();
  const params = useLocalSearchParams<{ bookingId?: string }>();
  const {
    isAuthenticated,
    bookings,
    payments,
    releaseBookingEscrow,
    submitBookingReview,
    updateBookingReview,
  } = useMarketplace();

  const targetBooking = useMemo(
    () =>
      bookings.find((b) => b.id === params.bookingId) ??
      bookings.find((b) => b.status === "Completed") ??
      bookings[0],
    [bookings, params.bookingId]
  );

  const existingReviewQuery = useBookingReview(
    targetBooking?.id,
    isAuthenticated && Boolean(targetBooking?.isLiveApi)
  );
  const existingReview = existingReviewQuery.data ?? null;
  const isEditing = Boolean(existingReview);

  const uploadPhotoMutation = useUploadReviewPhotoMutation();
  const hydratedReviewIdRef = useRef<string | null>(null);

  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    "Punctual",
    "Neat Work",
  ]);
  const [hireAgain, setHireAgain] = useState<WouldHireAgainOption>("definitely");
  const [comment, setComment] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [showPublicly, setShowPublicly] = useState(true);
  const [releaseEscrowOnSubmit, setReleaseEscrowOnSubmit] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);

  const heldEscrowPayment = useMemo(() => {
    if (!isAuthenticated || !targetBooking?.isLiveApi) return null;
    return (
      payments.find(
        (p) =>
          p.bookingId === targetBooking.id &&
          p.escrowStatus === "held" &&
          p.status === "escrowed"
      ) ?? null
    );
  }, [isAuthenticated, payments, targetBooking]);

  // Hydrate form when editing an already-submitted review
  useEffect(() => {
    if (!existingReview || hydratedReviewIdRef.current === existingReview.id) {
      return;
    }
    hydratedReviewIdRef.current = existingReview.id;
    setRating(existingReview.rating);
    setSelectedTags(Array.isArray(existingReview.tags) ? existingReview.tags : []);
    if (existingReview.wouldHireAgain) {
      setHireAgain(existingReview.wouldHireAgain);
    }
    setComment(existingReview.comment || "");
    setPhotos(Array.isArray(existingReview.images) ? existingReview.images : []);
    setShowPublicly(existingReview.isPublic !== false);
  }, [existingReview]);

  const artisanName =
    existingReview?.artisanName ?? targetBooking?.artisanName ?? "Emeka Okafor";
  const artisanTrade =
    existingReview?.serviceTitle ?? targetBooking?.service ?? "Plumbing Repair";
  const artisanAvatar = targetBooking?.avatar ?? images.artisanEmeka;

  const toggleTag = (tagId: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const handlePickPhoto = async (source: "camera" | "library") => {
    if (photos.length >= MAX_REVIEW_PHOTOS) {
      Toast.show({
        type: "info",
        text1: "Photo Limit Reached",
        text2: `You can attach up to ${MAX_REVIEW_PHOTOS} photos per review.`,
      });
      return;
    }

    try {
      if (source === "camera") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Toast.show({
            type: "error",
            text1: "Camera Permission Needed",
            text2: "Allow camera access or pick a photo from your gallery.",
          });
          return;
        }
      }

      const pickerOptions: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.45,
        base64: true,
      };

      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(pickerOptions)
          : await ImagePicker.launchImageLibraryAsync(pickerOptions);

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (!asset.base64) {
        Toast.show({
          type: "error",
          text1: "Photo Read Failed",
          text2: "Please choose a different image.",
        });
        return;
      }

      const mime = asset.mimeType || "image/jpeg";
      const dataUri = `data:${mime};base64,${asset.base64}`;
      const captureSource = source === "camera" ? "camera" : "gallery";

      if (isAuthenticated) {
        setIsUploadingPhoto(true);
        try {
          const uploaded = await uploadPhotoMutation.mutateAsync({
            dataUri,
            captureSource,
          });
          setPhotos((prev) =>
            [...prev, uploaded.url].slice(0, MAX_REVIEW_PHOTOS)
          );
        } catch {
          // Fallback: review endpoint also externalizes inline data URIs safely
          setPhotos((prev) => [...prev, dataUri].slice(0, MAX_REVIEW_PHOTOS));
        } finally {
          setIsUploadingPhoto(false);
        }
      } else {
        setPhotos((prev) => [...prev, dataUri].slice(0, MAX_REVIEW_PHOTOS));
      }

      triggerSelectionHaptic();
      playMotionSound("pop");
    } catch {
      setIsUploadingPhoto(false);
      Toast.show({
        type: "error",
        text1: "Could Not Add Photo",
        text2: "Please try selecting the photo again.",
      });
    }
  };

  const handleRemovePhoto = (index: number) => {
    triggerLightHaptic();
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async () => {
    if (isSubmitting || isUploadingPhoto) return;

    const trimmedComment = comment.trim();
    if (trimmedComment.length < 3 && selectedTags.length === 0) {
      Toast.show({
        type: "error",
        text1: "Add a quick note or tag",
        text2: "Please select what went well or write a short comment.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && existingReview) {
        await updateBookingReview(existingReview.id, {
          rating,
          comment: trimmedComment,
          tags: selectedTags,
          images: photos,
          wouldHireAgain: hireAgain,
          isPublic: showPublicly,
        });
      } else {
        // Always save the review first so feedback is never lost if payout fails
        if (targetBooking) {
          await submitBookingReview({
            bookingId: targetBooking.id,
            rating,
            comment: trimmedComment,
            tags: selectedTags,
            images: photos,
            wouldHireAgain: hireAgain,
            isPublic: showPublicly,
            tipAmount: 0,
          });
        }

        // Release escrow only when explicitly confirmed by the customer
        if (heldEscrowPayment && releaseEscrowOnSubmit) {
          try {
            await releaseBookingEscrow(heldEscrowPayment.id);
          } catch (releaseErr) {
            const relMsg =
              releaseErr instanceof Error
                ? releaseErr.message
                : "Review saved, but escrow payout could not be released right now.";
            Toast.show({
              type: "info",
              text1: "Review Saved — Payout Pending",
              text2: relMsg,
            });
          }
        }
      }

      triggerSuccessHaptic();
      playMotionSound("celebrate");
      setCelebrateTick((t) => t + 1);
      const releasedNow = Boolean(
        !isEditing && heldEscrowPayment && releaseEscrowOnSubmit
      );
      Toast.show({
        type: "success",
        text1: isEditing ? "Review Updated!" : "Review Submitted!",
        text2: isEditing
          ? "Your changes have been saved."
          : releasedNow
            ? "Escrow payout initiated to your Skilled4U pro."
            : "Thank you for your feedback. Escrow remains held during the review window.",
      });
      showIsland({
        title: isEditing ? "Review Updated!" : "Review Submitted!",
        subtitle: `Rated ${artisanName} ${rating}★`,
        tone: "reward",
      });

      setTimeout(() => {
        router.back();
      }, 420);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not submit review right now.";
      Toast.show({ type: "error", text1: "Review Notice", text2: msg });
      showIsland({ title: "Review Notice", subtitle: msg, tone: "warning" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const bottomSafePad = Math.max(insets.bottom + 14, 24);

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />
      <CelebrationBurst triggerKey={celebrateTick} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Top Bar */}
        <View
          style={[
            styles.topBar,
            { paddingTop: Math.max(insets.top + 8, 20) },
          ]}
        >
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              playMotionSound("tap");
              router.back();
            }}
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={20} color={colors.brand.ink} />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerEyebrow}>
              {isEditing ? "UPDATE FEEDBACK" : "SERVICE COMPLETED"}
            </Text>
            <Text style={styles.headerTitle}>
              {isEditing
                ? "Edit Your Review"
                : heldEscrowPayment
                  ? "Rate & Release Payment"
                  : "Rate Your Pro"}
            </Text>
          </View>
          <View style={{ width: 42 }} />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {existingReviewQuery.isLoading ? (
            <View style={styles.loadingBanner}>
              <ActivityIndicator size="small" color={colors.brand.royal} />
              <Text style={styles.loadingBannerText}>
                Checking existing review...
              </Text>
            </View>
          ) : null}

          {/* Artisan Hero + 5-Star Rating Card */}
          <Animated.View entering={FadeInDown.duration(280)}>
            <GlossyCard
              variant="white"
              borderRadius={28}
              style={{ marginBottom: 18 }}
              contentStyle={styles.heroCard}
            >
              <View style={styles.avatarWrap}>
                <Image
                  source={artisanAvatar}
                  style={styles.avatarImg}
                  resizeMode="cover"
                />
                <View style={styles.doneBadge}>
                  <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                </View>
              </View>

              <Text style={styles.proName}>{artisanName}</Text>
              <Text style={styles.proSub}>{artisanTrade}</Text>

              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = star <= rating;
                  return (
                    <Pressable
                      key={star}
                      onPress={() => {
                        triggerSelectionHaptic();
                        playMotionSound("pop");
                        setRating(star);
                        if (star <= 2) {
                          setReleaseEscrowOnSubmit(false);
                        }
                      }}
                      style={styles.starBtn}
                    >
                      <Ionicons
                        name={filled ? "star" : "star-outline"}
                        size={38}
                        color={
                          filled ? colors.brand.royal : colors.brand.iceBorderStrong
                        }
                      />
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.ratingCaptionPill}>
                <Text style={styles.ratingCaptionText}>
                  {rating === 5
                    ? "Outstanding Experience!"
                    : rating === 4
                      ? "Great Service"
                      : rating === 3
                        ? "Good, Met Expectations"
                        : rating === 2
                          ? "Below Expectations"
                          : "Needs Serious Improvement"}
                </Text>
              </View>
            </GlossyCard>
          </Animated.View>

          {/* What Went Well Checkboxes */}
          <Animated.View entering={FadeInDown.delay(60).duration(280)}>
            <Text style={styles.sectionLabel}>What went well?</Text>
            <View style={styles.checkStack}>
              {COMPLIMENT_CHECKS.map((item) => (
                <GlossyCheckbox
                  key={item.id}
                  label={item.label}
                  subtitle={item.sub}
                  checked={selectedTags.includes(item.id)}
                  onToggle={() => toggleTag(item.id)}
                />
              ))}
            </View>
          </Animated.View>

          {/* Hire Again Dropdown + Written Feedback + Photos */}
          <Animated.View
            entering={FadeInDown.delay(110).duration(280)}
            style={{ marginTop: 18 }}
          >
            <GlossySelectDropdown
              label="Would you hire this artisan again?"
              selectedId={hireAgain}
              onSelect={(id) => setHireAgain(id as WouldHireAgainOption)}
              options={HIRE_AGAIN_OPTIONS}
            />

            <GlossyInput
              label="Write a Review"
              optionalTag="(Optional if tags selected)"
              value={comment}
              onChangeText={setComment}
              placeholder="Share details about workmanship, punctuality, and communication..."
              multiline
              numberOfLines={3}
            />

            {/* Customer Photos Picker (Up to 4 Photos) */}
            <View className="flex-row items-center justify-between mb-2">
              <Text style={styles.sectionLabel}>Add Photos of the Work</Text>
              <Text style={styles.photoCountLabel}>
                {photos.length}/{MAX_REVIEW_PHOTOS}
              </Text>
            </View>

            <View style={styles.photoSectionCard}>
              <View className="flex-row gap-2.5 mb-3">
                <Pressable
                  disabled={isUploadingPhoto || photos.length >= MAX_REVIEW_PHOTOS}
                  onPress={() => handlePickPhoto("camera")}
                  style={[
                    styles.photoActionBtn,
                    photos.length >= MAX_REVIEW_PHOTOS && styles.photoActionDisabled,
                  ]}
                >
                  <Ionicons
                    name="camera-outline"
                    size={17}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.photoActionText}>Take Photo</Text>
                </Pressable>

                <Pressable
                  disabled={isUploadingPhoto || photos.length >= MAX_REVIEW_PHOTOS}
                  onPress={() => handlePickPhoto("library")}
                  style={[
                    styles.photoActionBtn,
                    photos.length >= MAX_REVIEW_PHOTOS && styles.photoActionDisabled,
                  ]}
                >
                  <Ionicons
                    name="images-outline"
                    size={17}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.photoActionText}>From Gallery</Text>
                </Pressable>
              </View>

              {isUploadingPhoto ? (
                <View className="flex-row items-center justify-center py-2 mb-2">
                  <ActivityIndicator size="small" color={colors.brand.royal} />
                  <Text style={styles.uploadingText}>Uploading photo...</Text>
                </View>
              ) : null}

              {photos.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.photoStrip}
                >
                  {photos.map((photoRef, idx) => {
                    const resolvedUri = resolveMediaUrl(photoRef) || photoRef;
                    return (
                      <View key={`${photoRef.slice(-24)}-${idx}`} style={styles.photoThumbWrap}>
                        <Image
                          source={{ uri: resolvedUri }}
                          style={styles.photoThumbImg}
                          resizeMode="cover"
                        />
                        <Pressable
                          onPress={() => handleRemovePhoto(idx)}
                          style={styles.photoRemoveBtn}
                        >
                          <Ionicons name="close" size={12} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    );
                  })}
                </ScrollView>
              ) : (
                <Text style={styles.photoHintText}>
                  Show off the finished repair or installation so neighbors can
                  see the artisan&apos;s quality.
                </Text>
              )}
            </View>

            <GlossyCheckbox
              label="Display my review publicly on artisan profile"
              subtitle="Helps neighbors choose trusted professionals"
              checked={showPublicly}
              onToggle={setShowPublicly}
            />

            {!isEditing && heldEscrowPayment ? (
              <View style={{ marginTop: 12, gap: 10 }}>
                <GlossyCheckbox
                  label={`Release ₦${heldEscrowPayment.amount.toLocaleString()} escrow payout now`}
                  subtitle="Uncheck if you need to inspect further or report an issue (auto-releases after 48h)"
                  checked={releaseEscrowOnSubmit}
                  onToggle={setReleaseEscrowOnSubmit}
                />

                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    router.push(
                      `/(tabs)/support?tab=disputes&bookingId=${encodeURIComponent(
                        targetBooking?.id || ""
                      )}` as any
                    );
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    backgroundColor: "#FEF2F2",
                    borderWidth: 1,
                    borderColor: "#FCA5A5",
                    borderRadius: 18,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                  }}
                >
                  <View className="flex-row items-center flex-1 mr-2">
                    <Ionicons
                      name="shield-outline"
                      size={18}
                      color="#DC2626"
                    />
                    <View className="flex-1 ml-2.5">
                      <Text
                        style={{
                          fontFamily: "Poppins-SemiBold",
                          fontSize: 12.5,
                          color: "#991B1B",
                        }}
                      >
                        Issue with the work? Freeze Escrow &amp; Open Dispute
                      </Text>
                      <Text
                        style={{
                          fontFamily: "Poppins-Regular",
                          fontSize: 11,
                          color: "#B91C1C",
                        }}
                      >
                        Holds payment safely while Trust &amp; Safety reviews
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#DC2626" />
                </Pressable>
              </View>
            ) : null}
          </Animated.View>
        </ScrollView>

        {/* Pinned Safe-Area Glossy Bottom Dock */}
        <View style={[styles.bottomDock, { paddingBottom: bottomSafePad }]}>
          <GlossyButton
            title={
              isEditing
                ? "Save Updated Review"
                : heldEscrowPayment && releaseEscrowOnSubmit
                  ? "Submit Review & Release Payment"
                  : "Submit Review"
            }
            variant="blue"
            size="lg"
            loading={isSubmitting || isUploadingPhoto}
            rightIcon="checkmark-circle-outline"
            onPress={handleSubmit}
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F4F9FF",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  closeBtn: {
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
  headerCenter: {
    alignItems: "center",
  },
  headerEyebrow: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    letterSpacing: 0.9,
    color: colors.brand.royal,
  },
  headerTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 17.5,
    color: colors.brand.ink,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 28,
  },
  loadingBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 12,
  },
  loadingBannerText: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.slate,
  },
  heroCard: {
    alignItems: "center",
    paddingVertical: 22,
    paddingHorizontal: 18,
  },
  avatarWrap: {
    width: 78,
    height: 78,
    position: "relative",
    marginBottom: 12,
  },
  avatarImg: {
    width: "100%",
    height: "100%",
    borderRadius: 28,
    borderCurve: "continuous",
    borderWidth: 3,
    borderColor: colors.brand.iceTint,
  },
  doneBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.brand.royal,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  proName: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    color: colors.brand.ink,
  },
  proSub: {
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.slate,
    marginBottom: 14,
  },
  starsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginBottom: 12,
  },
  starBtn: {
    padding: 4,
  },
  ratingCaptionPill: {
    backgroundColor: colors.brand.iceTint,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
  },
  ratingCaptionText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  sectionLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
    marginBottom: 10,
  },
  photoCountLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  photoSectionCard: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 14,
    marginBottom: 18,
    ...shadows.card,
  },
  photoActionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 11,
    borderRadius: 15,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorderStrong,
  },
  photoActionDisabled: {
    opacity: 0.45,
  },
  photoActionText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
  },
  uploadingText: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: colors.brand.royal,
    marginLeft: 8,
  },
  photoStrip: {
    gap: 10,
    paddingVertical: 2,
  },
  photoThumbWrap: {
    width: 82,
    height: 82,
    borderRadius: 16,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
  },
  photoThumbImg: {
    width: "100%",
    height: "100%",
  },
  photoRemoveBtn: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(7, 26, 56, 0.78)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoHintText: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    lineHeight: 18,
    color: colors.brand.slate,
  },
  checkStack: {
    gap: 9,
  },
  tipRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  tipPill: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    ...shadows.card,
  },
  tipPillActive: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
    ...shadows.blueGlow,
  },
  tipText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  bottomDock: {
    backgroundColor: "rgba(255, 255, 255, 0.97)",
    borderTopWidth: 1,
    borderTopColor: "rgba(22, 100, 246, 0.10)",
    paddingHorizontal: 20,
    paddingTop: 14,
    ...shadows.floatingBar,
  },
});
