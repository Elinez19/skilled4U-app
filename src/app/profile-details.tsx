import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { authApi } from "../api/auth.api";
import { GlossyBackdrop, GlossyButton } from "../components/motion";
import { colors, shadows } from "../constants/theme";
import { useMarketplace } from "../context/MarketplaceContext";
import { useArtisanMe, useUpdateArtisanMeMutation } from "../hooks/useArtisans";
import { useUpdateMeMutation } from "../hooks/useAuth";
import {
  artisanProfileUpdateSchema,
  extractZodErrors,
} from "../lib/validators/auth";
import { useDynamicIsland } from "../motion/DynamicIslandContext";

type ProfileFieldKey =
  | "name"
  | "trade"
  | "hourlyRateNumeric"
  | "about"
  | "bankName"
  | "bankAccountNumber"
  | "bankAccountName";

export default function ProfileDetailsScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const {
    isAuthenticated,
    authUser,
    artisanProfile: contextArtisan,
    role: activeRole,
    userAvatar,
    setUserAvatar,
  } = useMarketplace();
  const updateMeMutation = useUpdateMeMutation();
  const updateArtisanMeMutation = useUpdateArtisanMeMutation();

  const isArtisanAccount =
    authUser?.role === "artisan" || (!authUser && activeRole === "artisan");
  const artisanMeQuery = useArtisanMe(isAuthenticated && isArtisanAccount);
  const artisan = artisanMeQuery.data ?? contextArtisan;

  const [avatar, setAvatar] = useState<string | null>(userAvatar);
  const [avatarDataUri, setAvatarDataUri] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [fullName, setFullName] = useState(authUser?.name || "Elijah A.");
  const [email, setEmail] = useState(authUser?.email || "elijah@example.com");
  const [phoneNumber, setPhoneNumber] = useState(
    authUser?.phone?.replace(/^\+234\s*/, "") || "812 345 6789"
  );
  const [address, setAddress] = useState(
    authUser?.address || authUser?.city || "12 Freedom Street, Abuja"
  );
  const [role, setRole] = useState<"customer" | "artisan">(
    isArtisanAccount ? "artisan" : "customer"
  );

  // Artisan-specific fields synced with GET/PATCH /v1/artisans/me
  const [trade, setTrade] = useState(artisan?.trade || "");
  const [hourlyRate, setHourlyRate] = useState(
    artisan?.hourlyRateNumeric ? String(artisan.hourlyRateNumeric) : "15000"
  );
  const [about, setAbout] = useState(artisan?.about || "");
  const [bankName, setBankName] = useState(artisan?.bankName || "");
  const [bankAccountNumber, setBankAccountNumber] = useState(
    artisan?.bankAccountNumber || ""
  );
  const [bankAccountName, setBankAccountName] = useState(
    artisan?.bankAccountName || authUser?.name || ""
  );
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<ProfileFieldKey, string>>
  >({});

  useFocusEffect(
    useCallback(() => {
      if (userAvatar && !avatarDataUri) {
        setAvatar(userAvatar);
      }
      if (authUser) {
        setFullName(authUser.name);
        setEmail(authUser.email);
        if (authUser.phone) {
          setPhoneNumber(authUser.phone.replace(/^\+234\s*/, ""));
        }
        if (authUser.address || authUser.city) {
          setAddress(authUser.address || authUser.city || "");
        }
        setRole(authUser.role === "artisan" ? "artisan" : "customer");
        return;
      }

      const loadDraft = async () => {
        try {
          const raw = await AsyncStorage.getItem("skilled4u_user_draft");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.fullName) setFullName(parsed.fullName);
            if (parsed.email) setEmail(parsed.email);
            if (parsed.phoneNumber) setPhoneNumber(parsed.phoneNumber);
            if (parsed.address) setAddress(parsed.address);
            if (
              !avatarDataUri &&
              typeof parsed.avatar === "string" &&
              parsed.avatar.trim()
            ) {
              setAvatar(parsed.avatar);
            }
            if (parsed.role === "artisan" || parsed.role === "customer") {
              setRole(parsed.role);
            }
          }
        } catch {
          // ignore
        }
      };
      loadDraft();
    }, [authUser, avatarDataUri, userAvatar])
  );

  useEffect(() => {
    if (!artisan) return;
    if (artisan.trade) setTrade(artisan.trade);
    if (artisan.hourlyRateNumeric) {
      setHourlyRate(String(artisan.hourlyRateNumeric));
    }
    if (artisan.about) setAbout(artisan.about);
    if (artisan.bankName) setBankName(artisan.bankName);
    if (artisan.bankAccountNumber) {
      setBankAccountNumber(artisan.bankAccountNumber);
    }
    if (artisan.bankAccountName) setBankAccountName(artisan.bankAccountName);
  }, [artisan]);

  const clearError = (key: ProfileFieldKey) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const pickProfilePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      setAvatar(asset.uri);
      if (asset.base64) {
        const mime = asset.mimeType || "image/jpeg";
        setAvatarDataUri(`data:${mime};base64,${asset.base64}`);
      } else {
        setAvatarDataUri(null);
      }
    }
  };

  const isSaving =
    isUploadingAvatar ||
    updateMeMutation.isPending ||
    updateArtisanMeMutation.isPending;

  const handleSaveChanges = async () => {
    const cleanName = fullName.trim();
    const cleanAddress = address.trim();
    const cityPart = cleanAddress.split(",").slice(-1)[0]?.trim() || undefined;
    const formattedPhone = phoneNumber.trim()
      ? phoneNumber.trim().startsWith("+")
        ? phoneNumber.trim()
        : `+234${phoneNumber.trim().replace(/^0/, "")}`
      : undefined;

    if (role === "artisan") {
      const parsed = artisanProfileUpdateSchema.safeParse({
        name: cleanName,
        trade,
        hourlyRateNumeric: hourlyRate.replace(/[^\d]/g, ""),
        about,
        bankName,
        bankAccountNumber: bankAccountNumber.replace(/\D/g, ""),
        bankAccountName,
      });

      if (!parsed.success) {
        const { fieldErrors: nextErrors, firstMessage } =
          extractZodErrors<ProfileFieldKey>(parsed.error);
        setFieldErrors(nextErrors);
        Toast.show({
          type: "error",
          text1: "Check Your Profile Details",
          text2: firstMessage,
        });
        return;
      }
      setFieldErrors({});
    } else if (cleanName.length < 2) {
      setFieldErrors({ name: "Full name must be at least 2 characters" });
      Toast.show({
        type: "error",
        text1: "Invalid Name",
        text2: "Full name must be at least 2 characters.",
      });
      return;
    } else {
      setFieldErrors({});
    }

    try {
      let persistedAvatar: string | null = avatar;

      if (isAuthenticated) {
        let uploadedImageUrl: string | undefined;
        if (avatarDataUri) {
          setIsUploadingAvatar(true);
          try {
            const uploaded = await authApi.uploadKycDocument({
              documentType: "avatar",
              dataUri: avatarDataUri,
              captureSource: "gallery",
            });
            uploadedImageUrl = uploaded.url;
            persistedAvatar = uploaded.url;
          } finally {
            setIsUploadingAvatar(false);
          }
        }

        await updateMeMutation.mutateAsync({
          name: cleanName || undefined,
          phone: formattedPhone,
          address: cleanAddress || undefined,
          city: cityPart,
          ...(uploadedImageUrl ? { image: uploadedImageUrl } : {}),
        });

        if (role === "artisan") {
          const cleanNuban = bankAccountNumber.replace(/\D/g, "");
          await updateArtisanMeMutation.mutateAsync({
            trade: trade.trim() || undefined,
            hourlyRateNumeric:
              Number(hourlyRate.replace(/[^\d]/g, "")) || undefined,
            about: about.trim() || undefined,
            city: cityPart,
            address: cleanAddress || undefined,
            ...(uploadedImageUrl ? { profileImage: uploadedImageUrl } : {}),
            ...(bankName.trim() ? { bankName: bankName.trim() } : {}),
            ...(cleanNuban.length === 10
              ? { bankAccountNumber: cleanNuban }
              : {}),
            ...(bankAccountName.trim()
              ? { bankAccountName: bankAccountName.trim() }
              : {}),
          });
        }
      }

      if (persistedAvatar) {
        setUserAvatar(persistedAvatar);
      }

      const raw = await AsyncStorage.getItem("skilled4u_user_draft");
      const existing = raw ? JSON.parse(raw) : {};
      await AsyncStorage.setItem(
        "skilled4u_user_draft",
        JSON.stringify({
          ...existing,
          fullName: cleanName || "Elijah A.",
          email: email.trim() || "elijah@example.com",
          phoneNumber: phoneNumber.trim(),
          address: cleanAddress,
          ...(persistedAvatar ? { avatar: persistedAvatar } : {}),
        })
      );

      Toast.show({
        type: "success",
        text1: "Profile Saved!",
        text2:
          role === "artisan"
            ? "Your artisan profile & payout details have been synced."
            : "Your profile details have been updated.",
      });
      showIsland({
        title: "Profile Saved!",
        subtitle: "Your details have been synced",
        tone: "success",
      });
      router.back();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not save profile";
      Toast.show({
        type: "error",
        text1: "Update Failed",
        text2: msg,
      });
      showIsland({
        title: "Update Failed",
        subtitle: msg,
        tone: "warning",
      });
    }
  };

  const kycStatus = artisan?.kycStatus || "pending";
  const isKycActionRequired =
    kycStatus === "rejected" ||
    kycStatus === "resubmission_required" ||
    kycStatus === "reverification_required";

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      {/* Header */}
      <View className="flex-row items-center px-5 pt-2 pb-3">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-white border border-[#D6ECFA] items-center justify-center mr-3"
        >
          <Ionicons name="arrow-back" size={20} color="#003B73" />
        </TouchableOpacity>
        <Text
          className="text-[20px] text-[#003B73]"
          style={{ fontFamily: "Poppins-Bold" }}
        >
          Edit Profile
        </Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Avatar Section */}
          <View className="items-center my-4">
            <TouchableOpacity onPress={pickProfilePhoto} className="relative">
              <View className="w-24 h-24 rounded-full overflow-hidden bg-[#E6F7FF] border-2 border-[#00A8E8] items-center justify-center">
                {avatar ? (
                  <Image
                    source={{ uri: avatar }}
                    className="w-full h-full"
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons name="person-outline" size={38} color="#00A8E8" />
                )}
              </View>
              <View className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#1664F6] border-2 border-white items-center justify-center">
                <Ionicons name="camera" size={14} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
          </View>

          {/* Artisan KYC Status Shortcut */}
          {role === "artisan" ? (
            <Pressable
              onPress={() => router.push("/artisan-kyc" as any)}
              style={styles.kycShortcutCard}
            >
              <View className="flex-row items-center flex-1 mr-2">
                <View style={styles.kycIconWrap}>
                  <Ionicons
                    name={
                      kycStatus === "verified"
                        ? "shield-checkmark"
                        : isKycActionRequired
                          ? "alert-circle"
                          : "document-text-outline"
                    }
                    size={20}
                    color={
                      kycStatus === "verified"
                        ? "#059669"
                        : isKycActionRequired
                          ? "#DC2626"
                          : colors.brand.royal
                    }
                  />
                </View>
                <View className="flex-1">
                  <Text style={styles.kycTitle}>
                    KYC Status:{" "}
                    {kycStatus === "verified"
                      ? "Verified"
                      : isKycActionRequired
                        ? "Action Required"
                        : "Pending Verification"}
                  </Text>
                  <Text style={styles.kycSub} numberOfLines={1}>
                    {artisan?.ninMasked
                      ? `NIN: ${artisan.ninMasked} • Tap to view or update`
                      : "Tap to submit your NIN, selfie & ID"}
                  </Text>
                </View>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.brand.slate}
              />
            </Pressable>
          ) : null}

          {/* Core Account Fields */}
          <View className="mb-4">
            <Text
              className="text-[13.5px] text-[#003B73] mb-1.5"
              style={{ fontFamily: "Poppins-SemiBold" }}
            >
              Full Name
            </Text>
            <View
              className={`border rounded-2xl px-4 h-12 justify-center ${
                fieldErrors.name
                  ? "border-[#DC2626] bg-[#FEF2F2]"
                  : "border-[#DCEFFB] bg-white"
              }`}
            >
              <TextInput
                value={fullName}
                onChangeText={(val) => {
                  setFullName(val);
                  clearError("name");
                }}
                placeholder="e.g. Emeka Okafor"
                placeholderTextColor="#8AA8C4"
                className="text-[14px] text-[#003B73]"
                style={{ fontFamily: "Poppins-Regular" }}
              />
            </View>
            {fieldErrors.name ? (
              <Text style={styles.errorText}>{fieldErrors.name}</Text>
            ) : null}
          </View>

          <View className="mb-4">
            <Text
              className="text-[13.5px] text-[#003B73] mb-1.5"
              style={{ fontFamily: "Poppins-SemiBold" }}
            >
              Email Address
            </Text>
            <View className="bg-[#F3F8FF] border border-[#DCEFFB] rounded-2xl px-4 h-12 justify-center">
              <TextInput
                value={email}
                editable={false}
                className="text-[14px] text-[#5B7C99]"
                style={{ fontFamily: "Poppins-Regular" }}
              />
            </View>
            <Text style={styles.helperText}>
              Email is bound to your Skilled4U account and cannot be edited here.
            </Text>
          </View>

          <View className="mb-4">
            <Text
              className="text-[13.5px] text-[#003B73] mb-1.5"
              style={{ fontFamily: "Poppins-SemiBold" }}
            >
              Phone Number
            </Text>
            <View className="flex-row">
              <View className="bg-white border border-[#DCEFFB] rounded-2xl px-3.5 h-12 flex-row items-center mr-2.5">
                <Text
                  className="text-[14px] text-[#003B73]"
                  style={{ fontFamily: "Poppins-Medium" }}
                >
                  🇳🇬 +234
                </Text>
              </View>
              <View className="flex-1 bg-white border border-[#DCEFFB] rounded-2xl px-4 h-12 justify-center">
                <TextInput
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  keyboardType="phone-pad"
                  placeholder="812 345 6789"
                  placeholderTextColor="#8AA8C4"
                  className="text-[14px] text-[#003B73]"
                  style={{ fontFamily: "Poppins-Regular" }}
                />
              </View>
            </View>
          </View>

          <View className="mb-5">
            <Text
              className="text-[13.5px] text-[#003B73] mb-1.5"
              style={{ fontFamily: "Poppins-SemiBold" }}
            >
              Address
            </Text>
            <View className="bg-white border border-[#DCEFFB] rounded-2xl px-4 h-12 justify-center">
              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder="e.g. 12 Freedom Street, Abuja"
                placeholderTextColor="#8AA8C4"
                className="text-[14px] text-[#003B73]"
                style={{ fontFamily: "Poppins-Regular" }}
              />
            </View>
          </View>

          {/* Artisan Trade, Rate, Bio & Payout Bank Details */}
          {role === "artisan" ? (
            <View style={styles.artisanSectionCard}>
              <Text style={styles.sectionHeading}>
                Artisan Trade & Payout Details
              </Text>

              <View className="mb-4">
                <Text style={styles.label}>Primary Trade</Text>
                <View
                  className={`border rounded-2xl px-4 h-12 justify-center ${
                    fieldErrors.trade
                      ? "border-[#DC2626] bg-[#FEF2F2]"
                      : "border-[#DCEFFB] bg-[#F8FBFF]"
                  }`}
                >
                  <TextInput
                    value={trade}
                    onChangeText={(val) => {
                      setTrade(val);
                      clearError("trade");
                    }}
                    placeholder="e.g. Master Plumber, AC Technician"
                    placeholderTextColor="#8AA8C4"
                    className="text-[14px] text-[#003B73]"
                    style={{ fontFamily: "Poppins-Regular" }}
                  />
                </View>
                {fieldErrors.trade ? (
                  <Text style={styles.errorText}>{fieldErrors.trade}</Text>
                ) : null}
              </View>

              <View className="mb-4">
                <Text style={styles.label}>Starting Rate (₦)</Text>
                <View
                  className={`border rounded-2xl px-4 h-12 justify-center ${
                    fieldErrors.hourlyRateNumeric
                      ? "border-[#DC2626] bg-[#FEF2F2]"
                      : "border-[#DCEFFB] bg-[#F8FBFF]"
                  }`}
                >
                  <TextInput
                    value={hourlyRate}
                    onChangeText={(val) => {
                      setHourlyRate(val.replace(/[^\d]/g, ""));
                      clearError("hourlyRateNumeric");
                    }}
                    keyboardType="number-pad"
                    placeholder="e.g. 15000"
                    placeholderTextColor="#8AA8C4"
                    className="text-[14px] text-[#003B73]"
                    style={{ fontFamily: "Poppins-Regular" }}
                  />
                </View>
                {fieldErrors.hourlyRateNumeric ? (
                  <Text style={styles.errorText}>
                    {fieldErrors.hourlyRateNumeric}
                  </Text>
                ) : null}
              </View>

              <View className="mb-4">
                <Text style={styles.label}>Professional Bio</Text>
                <View
                  className={`border rounded-2xl px-4 py-3 ${
                    fieldErrors.about
                      ? "border-[#DC2626] bg-[#FEF2F2]"
                      : "border-[#DCEFFB] bg-[#F8FBFF]"
                  }`}
                >
                  <TextInput
                    value={about}
                    onChangeText={(val) => {
                      setAbout(val);
                      clearError("about");
                    }}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    placeholder="Describe your craft, certifications, and years of experience..."
                    placeholderTextColor="#8AA8C4"
                    className="text-[13.5px] text-[#003B73] min-h-16"
                    style={{ fontFamily: "Poppins-Regular" }}
                  />
                </View>
                {fieldErrors.about ? (
                  <Text style={styles.errorText}>{fieldErrors.about}</Text>
                ) : null}
              </View>

              <View className="mb-4">
                <Text style={styles.label}>Settlement Bank</Text>
                <View
                  className={`border rounded-2xl px-4 h-12 justify-center ${
                    fieldErrors.bankName
                      ? "border-[#DC2626] bg-[#FEF2F2]"
                      : "border-[#DCEFFB] bg-[#F8FBFF]"
                  }`}
                >
                  <TextInput
                    value={bankName}
                    onChangeText={(val) => {
                      setBankName(val);
                      clearError("bankName");
                    }}
                    placeholder="e.g. GTBank, Access Bank, OPay"
                    placeholderTextColor="#8AA8C4"
                    className="text-[14px] text-[#003B73]"
                    style={{ fontFamily: "Poppins-Regular" }}
                  />
                </View>
                {fieldErrors.bankName ? (
                  <Text style={styles.errorText}>{fieldErrors.bankName}</Text>
                ) : null}
              </View>

              <View className="mb-4">
                <Text style={styles.label}>10-Digit NUBAN Account Number</Text>
                <View
                  className={`border rounded-2xl px-4 h-12 justify-center ${
                    fieldErrors.bankAccountNumber
                      ? "border-[#DC2626] bg-[#FEF2F2]"
                      : "border-[#DCEFFB] bg-[#F8FBFF]"
                  }`}
                >
                  <TextInput
                    value={bankAccountNumber}
                    onChangeText={(val) => {
                      setBankAccountNumber(val.replace(/\D/g, "").slice(0, 10));
                      clearError("bankAccountNumber");
                    }}
                    keyboardType="number-pad"
                    maxLength={10}
                    placeholder="e.g. 0123456789"
                    placeholderTextColor="#8AA8C4"
                    className="text-[14px] text-[#003B73]"
                    style={{ fontFamily: "Poppins-Regular" }}
                  />
                </View>
                {fieldErrors.bankAccountNumber ? (
                  <Text style={styles.errorText}>
                    {fieldErrors.bankAccountNumber}
                  </Text>
                ) : null}
              </View>

              <View>
                <Text style={styles.label}>Bank Account Name</Text>
                <View className="bg-[#F8FBFF] border border-[#DCEFFB] rounded-2xl px-4 h-12 justify-center">
                  <TextInput
                    value={bankAccountName}
                    onChangeText={setBankAccountName}
                    placeholder="Name on your settlement bank account"
                    placeholderTextColor="#8AA8C4"
                    className="text-[14px] text-[#003B73]"
                    style={{ fontFamily: "Poppins-Regular" }}
                  />
                </View>
              </View>
            </View>
          ) : null}

          <GlossyButton
            title="Save Changes"
            variant="blue"
            rightIcon="checkmark"
            onPress={handleSaveChanges}
            loading={isSaving}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  kycShortcutCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 14,
    marginBottom: 18,
    ...shadows.card,
  },
  kycIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  kycTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
  kycSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  artisanSectionCard: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    padding: 16,
    marginBottom: 20,
    ...shadows.card,
  },
  sectionHeading: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
    marginBottom: 14,
  },
  label: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: "#003B73",
    marginBottom: 6,
  },
  helperText: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.muted,
    marginTop: 4,
    marginLeft: 4,
  },
  errorText: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: "#DC2626",
    marginTop: 4,
    marginLeft: 4,
  },
});
