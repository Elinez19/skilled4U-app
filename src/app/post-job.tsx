import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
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
import { AddressSelectionModal } from "../components/modals";
import {
  GlossyBackdrop,
  GlossyButton,
  GlossyCard,
  GlossyInput,
  GlossySegmentedControl,
  GlossySelectDropdown,
} from "../components/motion";
import { colors, shadows } from "../constants/theme";
import { useMarketplace } from "../context/MarketplaceContext";
import { useCreateJobPostingMutation } from "../hooks/useJobPostings";
import { ApiError } from "../lib/apiClient";
import { useDynamicIsland } from "../motion/DynamicIslandContext";
import { triggerLightHaptic, triggerSelectionHaptic } from "../motion/haptics";
import { playMotionSound } from "../motion/sounds";
import type { JobPostingUrgency } from "../types/api";

const MAX_PHOTOS = 4;

const FALLBACK_TRADES = [
  { id: "Plumbing", label: "Plumbing", subtitle: "Pipes, sinks, leaks & pumps", icon: "water-outline" as const },
  { id: "Electrical", label: "Electrical", subtitle: "Wiring, inverters, fans & breakers", icon: "flash-outline" as const },
  { id: "Carpentry", label: "Carpentry & Tiling", subtitle: "Doors, cabinets, tiles & woodwork", icon: "hammer-outline" as const },
  { id: "AC Repair", label: "AC & Cooling", subtitle: "Split AC install, servicing & gas", icon: "snow-outline" as const },
  { id: "Painting", label: "Painting & Finishing", subtitle: "Interior, exterior & POP work", icon: "color-palette-outline" as const },
  { id: "Cleaning", label: "Home Cleaning", subtitle: "Deep cleaning & post-construction", icon: "sparkles-outline" as const },
];

export default function PostJobScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showIsland } = useDynamicIsland();
  const { isAuthenticated, role, categories, savedAddress, coords } =
    useMarketplace();
  const createPostingMutation = useCreateJobPostingMutation();

  const tradeOptions = useMemo(() => {
    if (categories.length > 0) {
      return categories.slice(0, 10).map((cat) => ({
        id: cat.id,
        label: cat.title.replace("\n", " "),
        subtitle:
          cat.subServices?.slice(0, 2).join(" • ") || "Verified trade category",
        icon: "construct-outline" as const,
      }));
    }
    return FALLBACK_TRADES;
  }, [categories]);

  const [selectedTradeId, setSelectedTradeId] = useState<string>(
    tradeOptions[0]?.id ?? "Plumbing"
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [urgency, setUrgency] = useState<JobPostingUrgency>("standard");
  const [budgetMinStr, setBudgetMinStr] = useState("15000");
  const [budgetMaxStr, setBudgetMaxStr] = useState("30000");
  const [address, setAddress] = useState(
    savedAddress || "12 Freedom Street, Wuse 2, Abuja"
  );
  const [jobCoords, setJobCoords] = useState(coords);
  const [photos, setPhotos] = useState<string[]>([]);
  const [showAddressPicker, setShowAddressPicker] = useState(false);

  const selectedTradeOption =
    tradeOptions.find((t) => t.id === selectedTradeId) ?? tradeOptions[0];

  const handlePickPhoto = async () => {
    if (photos.length >= MAX_PHOTOS) {
      Toast.show({
        type: "info",
        text1: "Photo Limit Reached",
        text2: `Up to ${MAX_PHOTOS} photos can be attached to a job posting.`,
      });
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.45,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]?.base64) return;
    const asset = result.assets[0];
    const mime = asset.mimeType || "image/jpeg";
    setPhotos((prev) =>
      [...prev, `data:${mime};base64,${asset.base64}`].slice(0, MAX_PHOTOS)
    );
    triggerSelectionHaptic();
    playMotionSound("pop");
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      Toast.show({
        type: "error",
        text1: "Sign In Required",
        text2: "Please sign in as a customer to post a job and receive quotes.",
      });
      return;
    }
    if (role === "artisan") {
      Toast.show({
        type: "error",
        text1: "Customer Account Required",
        text2: "Artisan accounts cannot post customer jobs.",
      });
      return;
    }
    if (title.trim().length < 4) {
      Toast.show({
        type: "error",
        text1: "Add a Job Title",
        text2: "Enter a clear title (at least 4 characters).",
      });
      return;
    }
    if (description.trim().length < 10) {
      Toast.show({
        type: "error",
        text1: "Describe the Job",
        text2: "Add at least 10 characters so artisans can quote accurately.",
      });
      return;
    }

    const budgetMin = Math.max(5000, parseInt(budgetMinStr, 10) || 10000);
    const budgetMax = Math.max(
      budgetMin,
      parseInt(budgetMaxStr, 10) || budgetMin + 10000
    );

    const matchedCat = categories.find((c) => c.id === selectedTradeId);

    try {
      const created = await createPostingMutation.mutateAsync({
        categoryId: matchedCat?.id ?? null,
        trade: matchedCat?.title || selectedTradeOption?.label || "General",
        title: title.trim(),
        description: description.trim(),
        photos,
        address: address.trim(),
        city: address.split(",").slice(-1)[0]?.trim() || "Abuja",
        latitude: jobCoords.lat,
        longitude: jobCoords.lon,
        urgency,
        budgetMin,
        budgetMax,
      });

      playMotionSound("celebrate");
      showIsland({
        title: "Job Posted Live!",
        subtitle: "Nearby verified artisans have been notified to send quotes",
        tone: "reward",
      });
      router.replace(`/job/${encodeURIComponent(created.id)}` as any);
    } catch (err) {
      const isRouteMissing = err instanceof ApiError && err.status === 404;
      Toast.show({
        type: "error",
        text1: isRouteMissing
          ? "Backend Update Required"
          : "Could Not Post Job",
        text2: isRouteMissing
          ? "Deploy skilled4u-web (or point EXPO_PUBLIC_API_URL to local dev) to enable /v1/job-postings."
          : err instanceof Error
            ? err.message
            : "Please check your details and try again.",
      });
    }
  };

  const bottomSafePad = Math.max(insets.bottom + 14, 24);

  return (
    <View style={styles.root}>
      <GlossyBackdrop variant="app" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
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
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerEyebrow}>RECEIVE ARTISAN QUOTES</Text>
            <Text style={styles.headerTitle}>Post a Job</Text>
          </View>
          <View style={{ width: 42 }} />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View entering={FadeInDown.duration(240)}>
            <GlossyCard
              variant="ice"
              borderRadius={22}
              style={{ marginBottom: 16 }}
              contentStyle={styles.infoBanner}
            >
              <Ionicons
                name="shield-checkmark"
                size={20}
                color={colors.brand.royal}
              />
              <Text style={styles.infoBannerText}>
                Verified nearby artisans review your brief and send itemized
                quotes. You only fund escrow after picking your preferred pro.
              </Text>
            </GlossyCard>

            <GlossySelectDropdown
              label="Trade Category"
              selectedId={selectedTradeId}
              onSelect={setSelectedTradeId}
              options={tradeOptions}
            />

            <GlossyInput
              label="Job Title"
              leftIcon="briefcase-outline"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Replace kitchen mixer tap & fix leak"
            />

            <GlossyInput
              label="Scope of Work & Details"
              value={description}
              onChangeText={setDescription}
              placeholder="Describe the problem, measurements, materials needed, or access notes..."
              multiline
              numberOfLines={4}
            />

            <Text style={styles.sectionLabel}>Urgency</Text>
            <GlossySegmentedControl<JobPostingUrgency>
              selectedId={urgency}
              onSelect={setUrgency}
              options={[
                { id: "urgent", label: "Urgent", subtitle: "Today", icon: "flash" },
                { id: "standard", label: "Standard", subtitle: "1–3 days", icon: "calendar-outline" },
                { id: "flexible", label: "Flexible", subtitle: "This week", icon: "time-outline" },
              ]}
              style={{ marginBottom: 16 }}
            />

            <Text style={styles.sectionLabel}>Target Budget Range (₦)</Text>
            <View style={styles.budgetRow}>
              <View style={{ flex: 1 }}>
                <GlossyInput
                  label="Min (₦)"
                  keyboardType="numeric"
                  value={budgetMinStr}
                  onChangeText={(t) => setBudgetMinStr(t.replace(/[^0-9]/g, ""))}
                  placeholder="10000"
                />
              </View>
              <View style={{ flex: 1 }}>
                <GlossyInput
                  label="Max (₦)"
                  keyboardType="numeric"
                  value={budgetMaxStr}
                  onChangeText={(t) => setBudgetMaxStr(t.replace(/[^0-9]/g, ""))}
                  placeholder="30000"
                />
              </View>
            </View>

            <Text style={styles.sectionLabel}>Service Location</Text>
            <Pressable
              onPress={() => setShowAddressPicker(true)}
              style={styles.addressCard}
            >
              <Ionicons name="location" size={18} color={colors.brand.royal} />
              <Text style={styles.addressText} numberOfLines={2}>
                {address}
              </Text>
              <Text style={styles.changeLink}>Change</Text>
            </Pressable>

            <View style={styles.photoHeaderRow}>
              <Text style={styles.sectionLabel}>Site Photos (Optional)</Text>
              <Text style={styles.photoCounter}>
                {photos.length}/{MAX_PHOTOS}
              </Text>
            </View>
            <View style={styles.photoRow}>
              {photos.map((uri, idx) => (
                <View key={`jp-ph-${idx}`} style={styles.photoThumbWrap}>
                  <Image source={{ uri }} style={styles.photoThumb} />
                  <Pressable
                    onPress={() =>
                      setPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    style={styles.photoRemoveBtn}
                  >
                    <Ionicons name="close" size={12} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
              {photos.length < MAX_PHOTOS ? (
                <Pressable onPress={handlePickPhoto} style={styles.addPhotoBtn}>
                  <Ionicons
                    name="camera-outline"
                    size={22}
                    color={colors.brand.royal}
                  />
                  <Text style={styles.addPhotoText}>Add Photo</Text>
                </Pressable>
              ) : null}
            </View>
          </Animated.View>
        </ScrollView>

        <View style={[styles.bottomDock, { paddingBottom: bottomSafePad }]}>
          <GlossyButton
            title="Publish Job & Invite Quotes"
            variant="blue"
            size="lg"
            loading={createPostingMutation.isPending}
            rightIcon="arrow-forward"
            onPress={handleSubmit}
          />
        </View>
      </KeyboardAvoidingView>

      <AddressSelectionModal
        visible={showAddressPicker}
        role="customer"
        titleOverride="Select Job Location"
        primaryButtonLabel="Use This Location"
        onClose={() => setShowAddressPicker(false)}
        onAddressConfirmed={(addr) => {
          setAddress(addr.address);
          setJobCoords({ lat: addr.latitude, lon: addr.longitude });
          setShowAddressPicker(false);
        }}
      />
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
  headerCenter: {
    alignItems: "center",
  },
  headerEyebrow: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10,
    letterSpacing: 0.9,
    color: colors.brand.royal,
  },
  headerTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: colors.brand.ink,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  infoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
  },
  infoBannerText: {
    flex: 1,
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    lineHeight: 18,
    color: colors.brand.ink,
  },
  sectionLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
    marginBottom: 8,
  },
  budgetRow: {
    flexDirection: "row",
    gap: 12,
  },
  addressCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 14,
    marginBottom: 18,
    gap: 10,
    ...shadows.card,
  },
  addressText: {
    flex: 1,
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.ink,
  },
  changeLink: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
  },
  photoHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  photoCounter: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12,
    color: colors.brand.royal,
    marginBottom: 8,
  },
  photoRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 18,
  },
  photoThumbWrap: {
    width: 78,
    height: 78,
    borderRadius: 16,
    overflow: "hidden",
    position: "relative",
  },
  photoThumb: {
    width: "100%",
    height: "100%",
  },
  photoRemoveBtn: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(7,26,56,0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  addPhotoBtn: {
    width: 78,
    height: 78,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.brand.royal,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  addPhotoText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 10.5,
    color: colors.brand.royal,
  },
  bottomDock: {
    backgroundColor: "rgba(255,255,255,0.97)",
    borderTopWidth: 1,
    borderTopColor: "rgba(22,100,246,0.10)",
    paddingHorizontal: 20,
    paddingTop: 14,
    ...shadows.floatingBar,
  },
});
