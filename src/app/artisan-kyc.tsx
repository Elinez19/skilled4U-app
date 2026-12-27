import { InputField } from "@/components/InputField";
import { ModalSelector } from "@/components/ModalSelector";
import { SelectField } from "@/components/SelectField";
import { GlossyBackdrop, GlossyButton, GlossyCard } from "@/components/motion";
import { colors, shadows } from "@/constants/theme";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useArtisanMe } from "@/hooks/useArtisans";
import { useArtisanOnboardingMutation } from "@/hooks/useAuth";
import { resolveMediaUrl } from "@/lib/apiClient";
import { artisanKycSchema, extractZodErrors } from "@/lib/validators/auth";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

type KycIdType =
  | "nin_slip"
  | "national_id"
  | "drivers_license"
  | "voters_card"
  | "passport";

const ID_TYPE_OPTIONS: { label: string; value: KycIdType; subLabel: string }[] =
  [
    {
      label: "NIN Slip / Digital NIN",
      value: "nin_slip",
      subLabel: "NIMC Slip",
    },
    {
      label: "National Identity Card",
      value: "national_id",
      subLabel: "NIMC Card",
    },
    {
      label: "Driver's License",
      value: "drivers_license",
      subLabel: "FRSC License",
    },
    {
      label: "Permanent Voter's Card",
      value: "voters_card",
      subLabel: "INEC PVC",
    },
    {
      label: "International Passport",
      value: "passport",
      subLabel: "NIS Passport",
    },
  ];

const NIGERIAN_BANKS = [
  { label: "Guaranty Trust Bank (GTBank)", value: "GTBank" },
  { label: "Access Bank", value: "Access Bank" },
  { label: "Zenith Bank", value: "Zenith Bank" },
  { label: "First Bank of Nigeria", value: "First Bank" },
  { label: "United Bank for Africa (UBA)", value: "UBA" },
  { label: "OPay Digital Bank", value: "OPay" },
  { label: "Moniepoint MFB", value: "Moniepoint" },
  { label: "Kuda Bank", value: "Kuda Bank" },
  { label: "PalmPay", value: "PalmPay" },
  { label: "Fidelity Bank", value: "Fidelity Bank" },
  { label: "Stanbic IBTC Bank", value: "Stanbic IBTC" },
  { label: "Sterling Bank", value: "Sterling Bank" },
  { label: "Wema Bank", value: "Wema Bank" },
  { label: "Polaris Bank", value: "Polaris Bank" },
  { label: "First City Monument Bank (FCMB)", value: "FCMB" },
  { label: "Providus Bank", value: "Providus Bank" },
];

type KycFieldKey =
  | "ninNumber"
  | "kycIdType"
  | "bankName"
  | "bankAccountNumber"
  | "bankAccountName"
  | "kycSelfieUrl"
  | "kycIdDocumentUrl";

export default function ArtisanKycScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const { isAuthenticated, authUser, artisanProfile: contextArtisan } =
    useMarketplace();

  const artisanMeQuery = useArtisanMe(
    isAuthenticated && authUser?.role === "artisan"
  );
  const artisan = artisanMeQuery.data ?? contextArtisan;
  const kycMutation = useArtisanOnboardingMutation();

  const [ninNumber, setNinNumber] = useState("");
  const [kycIdType, setKycIdType] = useState<KycIdType>("nin_slip");
  const [bankName, setBankName] = useState(artisan?.bankName || "");
  const [bankAccountNumber, setBankAccountNumber] = useState(
    artisan?.bankAccountNumber || ""
  );
  const [bankAccountName, setBankAccountName] = useState(
    artisan?.bankAccountName || artisan?.name || authUser?.name || ""
  );
  const [selfieDataUri, setSelfieDataUri] = useState<string>(
    artisan?.kycSelfieUrl ? resolveMediaUrl(artisan.kycSelfieUrl) || "" : ""
  );
  const [idDocDataUri, setIdDocDataUri] = useState<string>(
    artisan?.kycIdDocumentUrl
      ? resolveMediaUrl(artisan.kycIdDocumentUrl) || ""
      : ""
  );

  const [showIdTypeModal, setShowIdTypeModal] = useState(false);
  const [showBankModal, setShowBankModal] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<KycFieldKey, string>>
  >({});

  useEffect(() => {
    if (!artisan) return;
    if (!bankName && artisan.bankName) setBankName(artisan.bankName);
    if (!bankAccountNumber && artisan.bankAccountNumber) {
      setBankAccountNumber(artisan.bankAccountNumber);
    }
    if (!bankAccountName && (artisan.bankAccountName || artisan.name)) {
      setBankAccountName(artisan.bankAccountName || artisan.name);
    }
    if (
      artisan.kycIdType &&
      ID_TYPE_OPTIONS.some((o) => o.value === artisan.kycIdType)
    ) {
      setKycIdType(artisan.kycIdType as KycIdType);
    }
    if (!selfieDataUri && artisan.kycSelfieUrl) {
      setSelfieDataUri(resolveMediaUrl(artisan.kycSelfieUrl) || "");
    }
    if (!idDocDataUri && artisan.kycIdDocumentUrl) {
      setIdDocDataUri(resolveMediaUrl(artisan.kycIdDocumentUrl) || "");
    }
  }, [artisan]);

  const clearError = (key: KycFieldKey) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const pickImageAsDataUri = async (
    target: "selfie" | "idDoc",
    source: "camera" | "library"
  ) => {
    try {
      if (source === "camera") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Toast.show({
            type: "error",
            text1: "Camera Permission Needed",
            text2: "Allow camera access or choose a photo from your gallery.",
          });
          return;
        }
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: target === "selfie" ? [1, 1] : [4, 3],
        quality: 0.35,
        base64: true,
        cameraType:
          target === "selfie"
            ? ImagePicker.CameraType.front
            : ImagePicker.CameraType.back,
      };

      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);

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

      if (target === "selfie") {
        setSelfieDataUri(dataUri);
        clearError("kycSelfieUrl");
      } else {
        setIdDocDataUri(dataUri);
        clearError("kycIdDocumentUrl");
      }
    } catch (err) {
      Toast.show({
        type: "error",
        text1: "Image Picker Error",
        text2:
          err instanceof Error ? err.message : "Could not capture image.",
      });
    }
  };

  const handleSubmitKyc = async () => {
    if (!isAuthenticated) {
      Toast.show({
        type: "error",
        text1: "Sign In Required",
        text2: "Sign in to your Artisan account to submit KYC documents.",
      });
      return;
    }

    const parsed = artisanKycSchema.safeParse({
      ninNumber: ninNumber.replace(/\D/g, ""),
      kycIdType,
      bankName,
      bankAccountNumber: bankAccountNumber.replace(/\D/g, ""),
      bankAccountName,
      kycSelfieUrl: selfieDataUri,
      kycIdDocumentUrl: idDocDataUri,
    });

    if (!parsed.success) {
      const { fieldErrors: nextErrors, firstMessage } =
        extractZodErrors<KycFieldKey>(parsed.error);
      setFieldErrors(nextErrors);
      Toast.show({
        type: "error",
        text1: "Incomplete KYC Details",
        text2: firstMessage,
      });
      return;
    }

    setFieldErrors({});
    try {
      await kycMutation.mutateAsync({
        step: "kyc_submission",
        ...parsed.data,
      });
      await artisanMeQuery.refetch();
      Toast.show({
        type: "success",
        text1: "KYC Submitted!",
        text2: "Skilled4U Trust & Safety will review your verification shortly.",
      });
      showIsland({
        title: "KYC Documents Submitted",
        subtitle: "Your NIN & bank payout details are now under review",
        tone: "success",
      });
      router.back();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not submit KYC verification.";
      Toast.show({
        type: "error",
        text1: "KYC Submission Failed",
        text2: msg,
      });
      showIsland({
        title: "KYC Submission Failed",
        subtitle: msg,
        tone: "warning",
      });
    }
  };

  const kycStatus = artisan?.kycStatus || "pending";
  const hasSubmittedKyc = Boolean(
    artisan?.ninMasked || artisan?.ninNumber || artisan?.kycSelfieUrl
  );
  const selectedIdLabel =
    ID_TYPE_OPTIONS.find((o) => o.value === kycIdType)?.label ||
    "NIN Slip / Digital NIN";

  const statusMeta =
    kycStatus === "verified"
      ? {
          bg: "#ECFDF5",
          border: "#A7F3D0",
          iconColor: "#059669",
          icon: "shield-checkmark" as const,
          title: "Identity Verified",
          body: `Your NIN (${artisan?.ninMasked || "verified"}) and payout account are approved. You are eligible for live dispatch and escrow payouts.`,
        }
      : kycStatus === "rejected"
        ? {
            bg: "#FEF2F2",
            border: "#FECACA",
            iconColor: "#DC2626",
            icon: "alert-circle" as const,
            title: "KYC Rejected — Action Needed",
            body:
              artisan?.kycRejectionReason ||
              "Your submitted NIN or ID photo could not be verified. Please re-upload clear photos and re-submit below.",
          }
        : hasSubmittedKyc
          ? {
              bg: "#EFF6FF",
              border: "#BFDBFE",
              iconColor: colors.brand.royal,
              icon: "time-outline" as const,
              title: "Verification Under Review",
              body: `We received your documents (NIN ${artisan?.ninMasked || "submitted"}). Trust & Safety reviews submissions within 24 hours.`,
            }
          : {
              bg: "#FFFBEB",
              border: "#FDE68A",
              iconColor: "#D97706",
              icon: "document-text-outline" as const,
              title: "Complete Your KYC Verification",
              body: "Submit your 11-digit NIN, live selfie, government ID, and 10-digit NUBAN settlement account to get verified.",
            };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
        <View className="flex-row items-center">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white border border-[#D6ECFA] items-center justify-center mr-3"
          >
            <Ionicons name="arrow-back" size={20} color="#003B73" />
          </TouchableOpacity>
          <View>
            <Text style={styles.pageTitle}>Artisan KYC</Text>
            <Text style={styles.pageSub}>Identity & Payout Verification</Text>
          </View>
        </View>

        {artisanMeQuery.isFetching ? (
          <ActivityIndicator size="small" color={colors.brand.royal} />
        ) : null}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Live Status Banner */}
          <View
            style={[
              styles.statusCard,
              {
                backgroundColor: statusMeta.bg,
                borderColor: statusMeta.border,
              },
            ]}
          >
            <View className="flex-row items-start">
              <Ionicons
                name={statusMeta.icon}
                size={22}
                color={statusMeta.iconColor}
                style={{ marginTop: 1, marginRight: 10 }}
              />
              <View className="flex-1">
                <Text style={styles.statusTitle}>{statusMeta.title}</Text>
                <Text style={styles.statusBody}>{statusMeta.body}</Text>
              </View>
            </View>
          </View>

          {kycStatus === "verified" ? (
            <GlossyCard
              variant="white"
              borderRadius={24}
              contentStyle={{ padding: 18 }}
            >
              <Text style={styles.sectionTitle}>Verified Credentials</Text>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>NIN (Masked)</Text>
                <Text style={styles.summaryValue}>
                  {artisan?.ninMasked || artisan?.ninNumber || "•••••••••••"}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Settlement Bank</Text>
                <Text style={styles.summaryValue}>
                  {artisan?.bankName || "Not set"}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Account Number</Text>
                <Text style={styles.summaryValue}>
                  {artisan?.bankAccountNumber || "Not set"}
                </Text>
              </View>
              <View style={[styles.summaryRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.summaryLabel}>Account Name</Text>
                <Text style={styles.summaryValue}>
                  {artisan?.bankAccountName || artisan?.name || "—"}
                </Text>
              </View>

              <GlossyButton
                title="Update Payout / Profile Details"
                variant="whiteBlue"
                rightIcon="chevron-forward"
                onPress={() => router.push("/profile-details")}
                style={{ marginTop: 14 }}
              />
            </GlossyCard>
          ) : (
            <View style={styles.formCard}>
              <Text style={styles.sectionTitle}>1. National Identity (NIN)</Text>
              <Text style={styles.sectionHint}>
                Encrypted with AES-256-GCM at rest. Never shared with clients.
              </Text>

              <InputField
                label="11-Digit NIN"
                placeholder="e.g. 12345678901"
                value={ninNumber}
                onChangeText={(val) => {
                  setNinNumber(val.replace(/\D/g, "").slice(0, 11));
                  clearError("ninNumber");
                }}
                error={fieldErrors.ninNumber}
                keyboardType="number-pad"
                maxLength={11}
                leftIcon="card-outline"
              />

              <SelectField
                label="Government ID Type"
                placeholder="Select ID document type"
                value={selectedIdLabel}
                onPress={() => setShowIdTypeModal(true)}
                className="mb-5"
              />

              <Text style={styles.sectionTitle}>2. Verification Photos</Text>
              <Text style={styles.sectionHint}>
                Take a clear live selfie and upload your matching government ID.
              </Text>

              {/* Live Selfie Picker */}
              <View className="mb-4">
                <Text style={styles.fieldLabel}>Live KYC Selfie</Text>
                <View style={styles.uploadBox}>
                  {selfieDataUri ? (
                    <Image
                      source={{ uri: selfieDataUri }}
                      style={styles.previewThumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.previewPlaceholder}>
                      <Ionicons
                        name="person-circle-outline"
                        size={36}
                        color={colors.brand.royal}
                      />
                    </View>
                  )}

                  <View className="flex-1 ml-3">
                    <Text style={styles.uploadTitle}>
                      {selfieDataUri ? "Selfie Attached ✓" : "Capture Live Selfie"}
                    </Text>
                    <View className="flex-row gap-2 mt-2">
                      <Pressable
                        onPress={() => pickImageAsDataUri("selfie", "camera")}
                        style={styles.uploadChipBlue}
                      >
                        <Ionicons name="camera-outline" size={14} color="#FFF" />
                        <Text style={styles.uploadChipBlueText}>Camera</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => pickImageAsDataUri("selfie", "library")}
                        style={styles.uploadChipLight}
                      >
                        <Ionicons
                          name="image-outline"
                          size={14}
                          color={colors.brand.royal}
                        />
                        <Text style={styles.uploadChipLightText}>Gallery</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
                {fieldErrors.kycSelfieUrl ? (
                  <Text style={styles.errorText}>{fieldErrors.kycSelfieUrl}</Text>
                ) : null}
              </View>

              {/* Government ID Document Picker */}
              <View className="mb-5">
                <Text style={styles.fieldLabel}>Government ID Photo</Text>
                <View style={styles.uploadBox}>
                  {idDocDataUri ? (
                    <Image
                      source={{ uri: idDocDataUri }}
                      style={styles.previewThumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.previewPlaceholder}>
                      <Ionicons
                        name="id-card-outline"
                        size={32}
                        color={colors.brand.royal}
                      />
                    </View>
                  )}

                  <View className="flex-1 ml-3">
                    <Text style={styles.uploadTitle}>
                      {idDocDataUri
                        ? "ID Document Attached ✓"
                        : "Upload Government ID"}
                    </Text>
                    <View className="flex-row gap-2 mt-2">
                      <Pressable
                        onPress={() => pickImageAsDataUri("idDoc", "camera")}
                        style={styles.uploadChipBlue}
                      >
                        <Ionicons name="camera-outline" size={14} color="#FFF" />
                        <Text style={styles.uploadChipBlueText}>Scan</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => pickImageAsDataUri("idDoc", "library")}
                        style={styles.uploadChipLight}
                      >
                        <Ionicons
                          name="image-outline"
                          size={14}
                          color={colors.brand.royal}
                        />
                        <Text style={styles.uploadChipLightText}>Gallery</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
                {fieldErrors.kycIdDocumentUrl ? (
                  <Text style={styles.errorText}>
                    {fieldErrors.kycIdDocumentUrl}
                  </Text>
                ) : null}
              </View>

              <Text style={styles.sectionTitle}>3. Escrow Payout Bank Account</Text>
              <Text style={styles.sectionHint}>
                Completed job payouts are settled directly to this Nigerian NUBAN account.
              </Text>

              <SelectField
                label="Settlement Bank"
                placeholder="Select your bank"
                value={bankName}
                onPress={() => setShowBankModal(true)}
                className="mb-2"
              />
              {fieldErrors.bankName ? (
                <Text style={[styles.errorText, { marginBottom: 12 }]}>
                  {fieldErrors.bankName}
                </Text>
              ) : null}

              <InputField
                label="10-Digit Account Number (NUBAN)"
                placeholder="e.g. 0123456789"
                value={bankAccountNumber}
                onChangeText={(val) => {
                  setBankAccountNumber(val.replace(/\D/g, "").slice(0, 10));
                  clearError("bankAccountNumber");
                }}
                error={fieldErrors.bankAccountNumber}
                keyboardType="number-pad"
                maxLength={10}
                leftIcon="business-outline"
              />

              <InputField
                label="Account Holder Name"
                placeholder="Full name on your bank account"
                value={bankAccountName}
                onChangeText={(val) => {
                  setBankAccountName(val);
                  clearError("bankAccountName");
                }}
                error={fieldErrors.bankAccountName}
                autoCapitalize="words"
                leftIcon="person-outline"
              />

              <GlossyButton
                title={
                  kycStatus === "rejected"
                    ? "Re-Submit KYC Verification"
                    : "Submit KYC for Verification"
                }
                variant="blue"
                rightIcon="shield-checkmark-outline"
                onPress={handleSubmitKyc}
                loading={kycMutation.isPending}
                style={{ marginTop: 6 }}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <ModalSelector
        visible={showIdTypeModal}
        onClose={() => setShowIdTypeModal(false)}
        title="Select Government ID Type"
        searchPlaceholder="Search ID type"
        options={ID_TYPE_OPTIONS}
        onSelect={(val) => {
          setKycIdType(val as KycIdType);
          clearError("kycIdType");
        }}
      />

      <ModalSelector
        visible={showBankModal}
        onClose={() => setShowBankModal(false)}
        title="Select Settlement Bank"
        searchPlaceholder="Search Nigerian bank"
        options={NIGERIAN_BANKS}
        onSelect={(val) => {
          setBankName(val);
          clearError("bankName");
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  pageTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 20,
    color: colors.brand.ink,
    lineHeight: 24,
  },
  pageSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 42,
  },
  statusCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 14,
    marginBottom: 16,
  },
  statusTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 14.5,
    color: colors.brand.ink,
    marginBottom: 2,
  },
  statusBody: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.brand.slate,
  },
  formCard: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    padding: 18,
    ...shadows.raised,
  },
  sectionTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 15.5,
    color: colors.brand.ink,
    marginBottom: 2,
  },
  sectionHint: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
    marginBottom: 12,
  },
  fieldLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
    marginBottom: 6,
  },
  uploadBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F6FAFF",
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 12,
  },
  previewThumb: {
    width: 64,
    height: 64,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.brand.royal,
  },
  previewPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  uploadChipBlue: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 5,
  },
  uploadChipBlueText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: "#FFFFFF",
  },
  uploadChipLight: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.iceBorderStrong,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 5,
  },
  uploadChipLightText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11.5,
    color: colors.brand.royal,
  },
  errorText: {
    fontFamily: "Poppins-Medium",
    fontSize: 12,
    color: "#DC2626",
    marginTop: 5,
    marginLeft: 4,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.brand.iceTint,
  },
  summaryLabel: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
  },
  summaryValue: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
  },
});
