import { InputField } from "@/components/InputField";
import { ModalSelector } from "@/components/ModalSelector";
import { SelectField } from "@/components/SelectField";
import { GlossyBackdrop, GlossyButton, GlossyCard } from "@/components/motion";
import { colors, shadows } from "@/constants/theme";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useArtisanMe } from "@/hooks/useArtisans";
import {
  useArtisanOnboardingMutation,
  useUploadKycDocumentMutation,
} from "@/hooks/useAuth";
import {
  useNigerianBanks,
  useResolveBankAccountMutation,
} from "@/hooks/usePayments";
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

const FALLBACK_NIGERIAN_BANKS = [
  { label: "Guaranty Trust Bank (GTBank)", value: "GTBank", code: "058" },
  { label: "Access Bank", value: "Access Bank", code: "044" },
  { label: "Zenith Bank", value: "Zenith Bank", code: "057" },
  { label: "First Bank of Nigeria", value: "First Bank", code: "011" },
  { label: "United Bank for Africa (UBA)", value: "UBA", code: "033" },
  { label: "OPay Digital Bank", value: "OPay", code: "999992" },
  { label: "Moniepoint MFB", value: "Moniepoint", code: "50515" },
  { label: "Kuda Bank", value: "Kuda Bank", code: "50211" },
  { label: "PalmPay", value: "PalmPay", code: "999991" },
  { label: "Fidelity Bank", value: "Fidelity Bank", code: "070" },
  { label: "Stanbic IBTC Bank", value: "Stanbic IBTC", code: "221" },
  { label: "Sterling Bank", value: "Sterling Bank", code: "232" },
  { label: "Wema Bank", value: "Wema Bank", code: "035" },
  { label: "Polaris Bank", value: "Polaris Bank", code: "076" },
  { label: "First City Monument Bank (FCMB)", value: "FCMB", code: "214" },
  { label: "Providus Bank", value: "Providus Bank", code: "101" },
];

const GUARANTOR_RELATIONSHIPS = [
  { label: "Spouse / Partner", value: "Spouse" },
  { label: "Parent", value: "Parent" },
  { label: "Sibling", value: "Sibling" },
  { label: "Trade Master / Supervisor", value: "Trade Master" },
  { label: "Community / Religious Leader", value: "Community Leader" },
  { label: "Close Relative / Friend", value: "Relative / Friend" },
];

type KycFieldKey =
  | "ninNumber"
  | "kycIdType"
  | "bankName"
  | "bankAccountNumber"
  | "bankAccountName"
  | "kycSelfieUrl"
  | "kycIdDocumentUrl"
  | "guarantorName"
  | "guarantorPhone"
  | "guarantorRelationship"
  | "termsAccepted";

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
  const uploadMutation = useUploadKycDocumentMutation();
  const banksQuery = useNigerianBanks(isAuthenticated);
  const resolveBankMutation = useResolveBankAccountMutation();

  const bankOptions = React.useMemo(() => {
    if (banksQuery.data && banksQuery.data.length > 0) {
      return banksQuery.data.map((b) => ({
        label: b.name,
        value: b.name,
        code: b.code,
      }));
    }
    return FALLBACK_NIGERIAN_BANKS;
  }, [banksQuery.data]);

  const [ninNumber, setNinNumber] = useState("");
  const [kycIdType, setKycIdType] = useState<KycIdType>("nin_slip");
  const [bankName, setBankName] = useState(artisan?.bankName || "");
  const [bankCode, setBankCode] = useState(artisan?.bankCode || "");
  const [bankAccountNumber, setBankAccountNumber] = useState(
    artisan?.bankAccountNumber || ""
  );
  const [bankAccountName, setBankAccountName] = useState(
    artisan?.bankAccountName || artisan?.name || authUser?.name || ""
  );
  const [bankResolveHint, setBankResolveHint] = useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string>(
    artisan?.kycSelfieUrl || ""
  );
  const [selfieSource, setSelfieSource] = useState<"camera" | "gallery">(
    artisan?.kycSelfieSource || "camera"
  );
  const [idDocUrl, setIdDocUrl] = useState<string>(
    artisan?.kycIdDocumentUrl || ""
  );
  const [tradeCertUrl, setTradeCertUrl] = useState<string>(
    artisan?.tradeCertificateUrl || ""
  );
  const [proofOfAddressUrl, setProofOfAddressUrl] = useState<string>(
    artisan?.kycProofOfAddressUrl || ""
  );
  const [guarantorName, setGuarantorName] = useState(
    artisan?.guarantorName || ""
  );
  const [guarantorPhone, setGuarantorPhone] = useState(
    artisan?.guarantorPhone || ""
  );
  const [guarantorRelationship, setGuarantorRelationship] = useState(
    artisan?.guarantorRelationship || ""
  );
  const [termsAccepted, setTermsAccepted] = useState<boolean>(
    Boolean(artisan?.termsAcceptedAt)
  );
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);

  const [showIdTypeModal, setShowIdTypeModal] = useState(false);
  const [showBankModal, setShowBankModal] = useState(false);
  const [showRelationModal, setShowRelationModal] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<KycFieldKey, string>>
  >({});

  useEffect(() => {
    if (!artisan) return;
    if (!bankName && artisan.bankName) setBankName(artisan.bankName);
    if (!bankCode && artisan.bankCode) setBankCode(artisan.bankCode);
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
    if (!selfieUrl && artisan.kycSelfieUrl) setSelfieUrl(artisan.kycSelfieUrl);
    if (!idDocUrl && artisan.kycIdDocumentUrl) {
      setIdDocUrl(artisan.kycIdDocumentUrl);
    }
    if (!tradeCertUrl && artisan.tradeCertificateUrl) {
      setTradeCertUrl(artisan.tradeCertificateUrl);
    }
    if (!proofOfAddressUrl && artisan.kycProofOfAddressUrl) {
      setProofOfAddressUrl(artisan.kycProofOfAddressUrl);
    }
    if (!guarantorName && artisan.guarantorName) {
      setGuarantorName(artisan.guarantorName);
    }
    if (!guarantorPhone && artisan.guarantorPhone) {
      setGuarantorPhone(artisan.guarantorPhone);
    }
    if (!guarantorRelationship && artisan.guarantorRelationship) {
      setGuarantorRelationship(artisan.guarantorRelationship);
    }
    if (artisan.termsAcceptedAt && !termsAccepted) {
      setTermsAccepted(true);
    }
  }, [artisan]);

  const clearError = (key: KycFieldKey) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const rejectedFields = artisan?.kycRejectedFields || [];
  const isFieldFlagged = (key: string) => rejectedFields.includes(key);

  const pickAndUploadDocument = async (
    target: "selfie" | "id_front" | "trade_certificate" | "proof_of_address",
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
        quality: 0.45,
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
      const captureSource = source === "camera" ? "camera" : "gallery";

      setUploadingTarget(target);
      let finalRef = dataUri;
      try {
        const uploaded = await uploadMutation.mutateAsync({
          documentType: target,
          dataUri,
          captureSource,
        });
        finalRef = uploaded.url;
      } catch {
        // Fallback: onboarding endpoint also externalizes inline data URIs safely
        finalRef = dataUri;
      } finally {
        setUploadingTarget(null);
      }

      if (target === "selfie") {
        setSelfieUrl(finalRef);
        setSelfieSource(captureSource);
        clearError("kycSelfieUrl");
      } else if (target === "id_front") {
        setIdDocUrl(finalRef);
        clearError("kycIdDocumentUrl");
      } else if (target === "trade_certificate") {
        setTradeCertUrl(finalRef);
      } else {
        setProofOfAddressUrl(finalRef);
      }
    } catch (err) {
      setUploadingTarget(null);
      Toast.show({
        type: "error",
        text1: "Image Picker Error",
        text2: err instanceof Error ? err.message : "Could not capture image.",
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
      kycSelfieUrl: selfieUrl,
      kycIdDocumentUrl: idDocUrl,
      guarantorName,
      guarantorPhone,
      guarantorRelationship,
      termsAccepted,
    });

    if (!parsed.success) {
      const { fieldErrors: nextErrors, firstMessage } =
        extractZodErrors<KycFieldKey>(parsed.error);
      setFieldErrors(nextErrors);
      Toast.show({
        type: "error",
        text1: "Incomplete Application",
        text2: firstMessage,
      });
      return;
    }

    setFieldErrors({});
    try {
      await kycMutation.mutateAsync({
        step: "kyc_submission",
        ...parsed.data,
        bankCode:
          bankCode ||
          bankOptions.find(
            (b) =>
              b.value.toLowerCase() === bankName.toLowerCase() ||
              b.label.toLowerCase() === bankName.toLowerCase()
          )?.code ||
          undefined,
        kycSelfieSource: selfieSource,
        tradeCertificateUrl: tradeCertUrl || undefined,
        kycProofOfAddressUrl: proofOfAddressUrl || undefined,
      });
      await artisanMeQuery.refetch();
      Toast.show({
        type: "success",
        text1: "Application Submitted!",
        text2: "Our admin team has been notified and will review shortly.",
      });
      showIsland({
        title: "Application Sent for Admin Review",
        subtitle: "We'll alert you the moment you're approved",
        tone: "success",
      });
      router.replace("/(tabs)?role=artisan" as any);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not submit KYC verification.";
      Toast.show({
        type: "error",
        text1: "Submission Failed",
        text2: msg,
      });
      showIsland({
        title: "KYC Submission Failed",
        subtitle: msg,
        tone: "warning",
      });
    }
  };

  const kycStatus = artisan?.kycStatus || "not_submitted";
  const isResubmission =
    kycStatus === "resubmission_required" ||
    kycStatus === "rejected" ||
    kycStatus === "reverification_required";
  const isPendingReview =
    kycStatus === "pending_review" || kycStatus === "under_review";
  const isRegulated =
    Boolean(artisan?.trade) &&
    /electri|solar|inverter|ac|refrigerat|hvac|gas/i.test(artisan?.trade || "");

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
          body: `Your NIN (${artisan?.ninMasked || "verified"}) and payout account are approved. You are eligible for live dispatch and protected payouts.`,
        }
      : isResubmission
        ? {
            bg: "#FEF2F2",
            border: "#FECACA",
            iconColor: "#DC2626",
            icon: "alert-circle" as const,
            title: "Action Required — Fix Flagged Items",
            body:
              artisan?.kycRejectionReason ||
              "Your submitted documents need a quick update. Fix the highlighted sections below and re-submit.",
          }
        : isPendingReview
          ? {
              bg: "#EFF6FF",
              border: "#BFDBFE",
              iconColor: colors.brand.royal,
              icon: "time-outline" as const,
              title: "Verification Under Admin Review",
              body: `We received your documents (NIN ${artisan?.ninMasked || "submitted"}). Trust & Safety reviews applications within 24 hours.`,
            }
          : {
              bg: "#FFFBEB",
              border: "#FDE68A",
              iconColor: "#D97706",
              icon: "document-text-outline" as const,
              title: "Final Step: Identity, Guarantor & Payout KYC",
              body: "Submit your 11-digit NIN, live selfie, government ID, emergency contact, and 10-digit NUBAN bank account so our admin team can approve your profile.",
            };

  const renderPreviewUri = (ref: string) =>
    ref.startsWith("data:image/") ? ref : resolveMediaUrl(ref) || ref;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      <View className="flex-row items-center justify-between px-5 pt-2 pb-3">
        <View className="flex-row items-center flex-1 min-w-0 mr-2">
          <TouchableOpacity
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace("/artisan-status" as any)
            }
            className="w-10 h-10 rounded-full bg-white border border-[#D6ECFA] items-center justify-center mr-3"
          >
            <Ionicons name="arrow-back" size={20} color="#003B73" />
          </TouchableOpacity>
          <View className="flex-1 min-w-0">
            <Text style={styles.pageTitle} numberOfLines={1}>
              Artisan Verification
            </Text>
            <Text style={styles.pageSub} numberOfLines={1}>
              Identity, Safety &amp; Payout KYC
            </Text>
          </View>
        </View>

        {artisanMeQuery.isFetching || uploadingTarget ? (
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
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Guarantor</Text>
                <Text style={styles.summaryValue}>
                  {artisan?.guarantorName || "On file"}
                </Text>
              </View>
              <View style={[styles.summaryRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.summaryLabel}>Account Holder</Text>
                <Text style={styles.summaryValue}>
                  {artisan?.bankAccountName || artisan?.name || "—"}
                </Text>
              </View>

              <GlossyButton
                title="Update Profile Details"
                variant="whiteBlue"
                rightIcon="chevron-forward"
                onPress={() => router.push("/profile-details")}
                style={{ marginTop: 14 }}
              />
            </GlossyCard>
          ) : (
            <View style={styles.formCard}>
              {/* 1. National Identity */}
              <View className="flex-row items-center justify-between">
                <Text style={styles.sectionTitle}>1. National Identity (NIN)</Text>
                {isFieldFlagged("nin") ? (
                  <Text style={styles.flagBadge}>Needs Fix</Text>
                ) : null}
              </View>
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

              {/* 2. Verification Photos */}
              <Text style={styles.sectionTitle}>2. Identity &amp; Trade Documents</Text>
              <Text style={styles.sectionHint}>
                Use your camera for a clear live selfie and upload matching government ID.
              </Text>

              {/* Live Selfie Picker */}
              <View className="mb-4">
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text style={styles.fieldLabel}>Live KYC Selfie *</Text>
                  {isFieldFlagged("selfie") ? (
                    <Text style={styles.flagBadge}>Fix Selfie</Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.uploadBox,
                    isFieldFlagged("selfie") ? styles.uploadBoxFlagged : null,
                  ]}
                >
                  {selfieUrl ? (
                    <Image
                      source={{ uri: renderPreviewUri(selfieUrl) }}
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
                      {uploadingTarget === "selfie"
                        ? "Uploading Selfie..."
                        : selfieUrl
                          ? `Selfie Attached (${selfieSource}) ✓`
                          : "Capture Live Selfie"}
                    </Text>
                    <View className="flex-row flex-wrap gap-2 mt-2">
                      <Pressable
                        onPress={() => pickAndUploadDocument("selfie", "camera")}
                        style={styles.uploadChipBlue}
                      >
                        <Ionicons name="camera-outline" size={14} color="#FFF" />
                        <Text style={styles.uploadChipBlueText}>Camera</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => pickAndUploadDocument("selfie", "library")}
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
              <View className="mb-4">
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text style={styles.fieldLabel}>Government ID Photo *</Text>
                  {isFieldFlagged("id_document") ? (
                    <Text style={styles.flagBadge}>Fix ID</Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.uploadBox,
                    isFieldFlagged("id_document")
                      ? styles.uploadBoxFlagged
                      : null,
                  ]}
                >
                  {idDocUrl ? (
                    <Image
                      source={{ uri: renderPreviewUri(idDocUrl) }}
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
                      {uploadingTarget === "id_front"
                        ? "Uploading ID..."
                        : idDocUrl
                          ? "ID Document Attached ✓"
                          : "Upload Government ID"}
                    </Text>
                    <View className="flex-row flex-wrap gap-2 mt-2">
                      <Pressable
                        onPress={() =>
                          pickAndUploadDocument("id_front", "camera")
                        }
                        style={styles.uploadChipBlue}
                      >
                        <Ionicons name="camera-outline" size={14} color="#FFF" />
                        <Text style={styles.uploadChipBlueText}>Scan</Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          pickAndUploadDocument("id_front", "library")
                        }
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

              {/* Optional Trade Certificate (Highlighted for Electrical/AC/Solar) */}
              <View className="mb-5">
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text style={styles.fieldLabel}>
                    Trade Certificate / License{" "}
                    <Text style={{ color: colors.brand.slate, fontFamily: "Poppins-Regular" }}>
                      ({isRegulated ? "Recommended for your trade" : "Optional"})
                    </Text>
                  </Text>
                  {isFieldFlagged("trade_certificate") ? (
                    <Text style={styles.flagBadge}>Fix Cert</Text>
                  ) : null}
                </View>
                <View style={styles.uploadBox}>
                  {tradeCertUrl ? (
                    <Image
                      source={{ uri: renderPreviewUri(tradeCertUrl) }}
                      style={styles.previewThumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.previewPlaceholder}>
                      <Ionicons
                        name="ribbon-outline"
                        size={30}
                        color={colors.brand.royal}
                      />
                    </View>
                  )}
                  <View className="flex-1 ml-3">
                    <Text style={styles.uploadTitle}>
                      {uploadingTarget === "trade_certificate"
                        ? "Uploading Certificate..."
                        : tradeCertUrl
                          ? "Certificate Attached ✓"
                          : "Upload Trade / Guild Certificate"}
                    </Text>
                    <View className="flex-row flex-wrap gap-2 mt-2">
                      <Pressable
                        onPress={() =>
                          pickAndUploadDocument("trade_certificate", "camera")
                        }
                        style={styles.uploadChipLight}
                      >
                        <Ionicons
                          name="camera-outline"
                          size={14}
                          color={colors.brand.royal}
                        />
                        <Text style={styles.uploadChipLightText}>Camera</Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          pickAndUploadDocument("trade_certificate", "library")
                        }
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
              </View>

              {/* 3. Emergency Contact / Guarantor */}
              <View className="flex-row items-center justify-between">
                <Text style={styles.sectionTitle}>
                  3. Emergency Contact / Guarantor
                </Text>
                {isFieldFlagged("guarantor") ? (
                  <Text style={styles.flagBadge}>Needs Fix</Text>
                ) : null}
              </View>
              <Text style={styles.sectionHint}>
                Required for in-home customer &amp; partner safety verification.
              </Text>

              <InputField
                label="Guarantor Full Name *"
                placeholder="e.g. Musa Ibrahim"
                value={guarantorName}
                onChangeText={(val) => {
                  setGuarantorName(val);
                  clearError("guarantorName");
                }}
                error={fieldErrors.guarantorName}
                autoCapitalize="words"
                leftIcon="people-outline"
              />

              <SelectField
                label="Relationship *"
                placeholder="Select relationship"
                value={guarantorRelationship}
                onPress={() => setShowRelationModal(true)}
                className="mb-2"
              />
              {fieldErrors.guarantorRelationship ? (
                <Text style={[styles.errorText, { marginBottom: 10 }]}>
                  {fieldErrors.guarantorRelationship}
                </Text>
              ) : null}

              <InputField
                label="Guarantor Phone Number *"
                placeholder="e.g. +234 803 123 4567"
                value={guarantorPhone}
                onChangeText={(val) => {
                  setGuarantorPhone(val);
                  clearError("guarantorPhone");
                }}
                error={fieldErrors.guarantorPhone}
                keyboardType="phone-pad"
                leftIcon="call-outline"
              />

              {/* 4. Payout Bank Account */}
              <View className="flex-row items-center justify-between mt-2">
                <Text style={styles.sectionTitle}>
                  4. Payout Bank Account
                </Text>
                {isFieldFlagged("bank_account") ? (
                  <Text style={styles.flagBadge}>Needs Fix</Text>
                ) : null}
              </View>
              <Text style={styles.sectionHint}>
                Account name should match your legal ID name for 90% NUBAN payouts.
              </Text>

              <SelectField
                label="Settlement Bank *"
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
                label="10-Digit Account Number (NUBAN) *"
                placeholder="e.g. 0123456789"
                value={bankAccountNumber}
                onChangeText={(val) => {
                  const digits = val.replace(/\D/g, "").slice(0, 10);
                  setBankAccountNumber(digits);
                  setBankResolveHint(null);
                  clearError("bankAccountNumber");
                  const activeCode =
                    bankCode ||
                    bankOptions.find(
                      (b) =>
                        b.value.toLowerCase() === bankName.toLowerCase() ||
                        b.label.toLowerCase() === bankName.toLowerCase()
                    )?.code;
                  if (digits.length === 10 && activeCode && isAuthenticated) {
                    resolveBankMutation.mutate(
                      { bankCode: activeCode, accountNumber: digits },
                      {
                        onSuccess: (res) => {
                          if (res.resolved && res.accountName) {
                            setBankAccountName(res.accountName);
                            setBankResolveHint(`Verified: ${res.accountName}`);
                            clearError("bankAccountName");
                          } else if (res.message) {
                            setBankResolveHint(res.message);
                          }
                        },
                      }
                    );
                  }
                }}
                error={fieldErrors.bankAccountNumber}
                keyboardType="number-pad"
                maxLength={10}
                leftIcon="business-outline"
              />
              {resolveBankMutation.isPending ? (
                <Text style={[styles.sectionHint, { marginTop: -8, marginBottom: 10 }]}>
                  Verifying NUBAN account with Bachs.io...
                </Text>
              ) : bankResolveHint ? (
                <Text style={[styles.sectionHint, { color: colors.brand.royal, marginTop: -8, marginBottom: 10 }]}>
                  {bankResolveHint}
                </Text>
              ) : null}

              <InputField
                label="Account Holder Name *"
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

              {/* 5. Partner Agreement & Escrow Consent */}
              <Pressable
                onPress={() => {
                  setTermsAccepted((prev) => !prev);
                  clearError("termsAccepted");
                }}
                style={styles.termsRow}
              >
                <View
                  style={[
                    styles.checkbox,
                    termsAccepted ? styles.checkboxChecked : null,
                  ]}
                >
                  {termsAccepted ? (
                    <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  ) : null}
                </View>
                <Text style={styles.termsText}>
                  I confirm all submitted documents are genuine and agree to the{" "}
                  <Text style={{ color: colors.brand.royal, fontFamily: "Poppins-SemiBold" }}>
                    Skilled4U Partner Code of Conduct, KYC Verification &amp; 90/10 Payout Policy
                  </Text>
                  .
                </Text>
              </Pressable>
              {fieldErrors.termsAccepted ? (
                <Text style={[styles.errorText, { marginBottom: 10 }]}>
                  {fieldErrors.termsAccepted}
                </Text>
              ) : null}

              <GlossyButton
                title={
                  isResubmission
                    ? "Re-Submit Application for Approval"
                    : "Submit Application for Admin Approval"
                }
                variant="blue"
                rightIcon="shield-checkmark-outline"
                onPress={handleSubmitKyc}
                loading={kycMutation.isPending || Boolean(uploadingTarget)}
                style={{ marginTop: 10 }}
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
        options={bankOptions}
        onSelect={(val) => {
          setBankName(val);
          const matched = bankOptions.find(
            (b) => b.value === val || b.label === val
          );
          if (matched?.code) {
            setBankCode(matched.code);
          }
          setBankResolveHint(null);
          clearError("bankName");
        }}
      />

      <ModalSelector
        visible={showRelationModal}
        onClose={() => setShowRelationModal(false)}
        title="Guarantor Relationship"
        searchPlaceholder="Search relationship"
        options={GUARANTOR_RELATIONSHIPS}
        onSelect={(val) => {
          setGuarantorRelationship(val);
          clearError("guarantorRelationship");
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
    paddingBottom: 44,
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
    fontSize: 15,
    color: colors.brand.ink,
    marginBottom: 2,
  },
  sectionHint: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
    marginBottom: 12,
  },
  flagBadge: {
    fontFamily: "Poppins-Bold",
    fontSize: 10.5,
    color: "#B45309",
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: "hidden",
  },
  fieldLabel: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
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
  uploadBoxFlagged: {
    borderColor: "#F59E0B",
    backgroundColor: "#FFFBEB",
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
  termsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#F6FAFF",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 12,
    marginTop: 6,
    marginBottom: 6,
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorderStrong,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
  },
  termsText: {
    flex: 1,
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    lineHeight: 18,
    color: colors.brand.ink,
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
    borderBottomColor: "#EBF3FF",
  },
  summaryLabel: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
  },
  summaryValue: {
    flexShrink: 1,
    textAlign: "right",
    marginLeft: 12,
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
});
