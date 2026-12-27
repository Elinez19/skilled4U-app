import { GlossyBackdrop, GlossyButton } from "@/components/motion";
import { InputField } from "@/components/InputField";
import { images } from "@/constants/images";
import { colors, shadows } from "@/constants/theme";
import { resolvePostAuthRoute, useVerifyOtpMutation } from "@/hooks/useAuth";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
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

export default function VerifyOtpScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const params = useLocalSearchParams<{
    email?: string;
    role?: string;
    fullName?: string;
    phoneCode?: string;
    phoneNumber?: string;
  }>();

  const role = params.role === "artisan" ? "artisan" : "customer";
  const email = (params.email || "").trim().toLowerCase();

  const [otp, setOtp] = useState("");
  const [resendCooldown, setResendCooldown] = useState(45);
  const verifyOtpMutation = useVerifyOtpMutation();

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleVerify = async () => {
    const cleanOtp = otp.replace(/\D/g, "").trim();
    if (cleanOtp.length !== 6) {
      showIsland({
        title: "6-Digit Code Required",
        subtitle: "Enter the 6-digit verification code sent to your email",
        tone: "warning",
      });
      return;
    }

    try {
      const session = await verifyOtpMutation.mutateAsync({
        email,
        action: "verify-email",
        otp: cleanOtp,
        portal: role,
      });

      const resolvedRoute = session?.user
        ? resolvePostAuthRoute(session)
        : `/(auth)/profile-setup?role=${role}`;

      const needsProfileSetup = resolvedRoute.startsWith("/(auth)/profile-setup");

      showIsland({
        title: "Email Verified!",
        subtitle: needsProfileSetup
          ? role === "artisan"
            ? "Next: set up your craft & coverage area"
            : "Next: confirm your service location"
          : "Welcome back to Skilled4U",
        tone: "success",
      });

      if (needsProfileSetup) {
        const nextUrl = `/(auth)/profile-setup?role=${role}&fullName=${encodeURIComponent(
          params.fullName || session?.user?.name || ""
        )}&email=${encodeURIComponent(email)}&phoneCode=${encodeURIComponent(
          params.phoneCode || "+234"
        )}&phoneNumber=${encodeURIComponent(params.phoneNumber || "")}`;

        router.replace(nextUrl as any);
      } else {
        router.replace(resolvedRoute as any);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Invalid or expired 6-digit code";
      showIsland({
        title: "Verification Failed",
        subtitle: msg,
        tone: "warning",
      });
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || !email) return;
    try {
      await verifyOtpMutation.mutateAsync({
        email,
        action: "send",
        type: "email-verification",
        portal: role,
      });
      setResendCooldown(60);
      showIsland({
        title: "Code Resent",
        subtitle: `A fresh 6-digit code was sent to ${email}`,
        tone: "info",
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not resend code right now";
      showIsland({
        title: "Resend Failed",
        subtitle: msg,
        tone: "warning",
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlossyBackdrop variant="onboarding" animatedOrbs />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-row items-center justify-between mb-6 pt-2">
            <Pressable
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace("/(auth)/sign-in");
                }
              }}
              style={styles.backCircle}
            >
              <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
            </Pressable>

            <View className="flex-row items-center">
              <Image
                source={images.logoIcon}
                style={{ width: 34, height: 34 }}
                resizeMode="contain"
              />
              <Text style={styles.brandWordmark}>
                Skilled<Text style={{ color: colors.brand.royal }}>4U</Text>
              </Text>
            </View>

            <View className="w-10" />
          </View>

          <View className="mb-5">
            <Text style={styles.heading}>Verify Your Email</Text>
            <Text style={styles.subheading}>
              We sent a 6-digit security code to{" "}
              <Text style={{ fontFamily: "Poppins-SemiBold", color: colors.brand.ink }}>
                {email || "your email"}
              </Text>
              . Enter it below to activate your account.
            </Text>
          </View>

          <View style={styles.formCard}>
            <InputField
              label="6-Digit Verification Code"
              placeholder="e.g. 482910"
              value={otp}
              onChangeText={(text) => setOtp(text.replace(/\D/g, "").slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
              leftIcon="shield-checkmark-outline"
            />

            <GlossyButton
              title="Verify & Continue"
              variant="blue"
              rightIcon="checkmark"
              onPress={handleVerify}
              loading={verifyOtpMutation.isPending}
            />

            <View className="flex-row items-center justify-center mt-4">
              <Text
                className="text-[13px] text-[#567299]"
                style={{ fontFamily: "Poppins-Regular" }}
              >
                Didn&apos;t receive the code?{" "}
              </Text>
              <TouchableOpacity
                disabled={resendCooldown > 0 || verifyOtpMutation.isPending}
                onPress={handleResend}
              >
                <Text
                  className={`text-[13px] ${
                    resendCooldown > 0 ? "text-[#94A8C4]" : "text-[#1664F6]"
                  }`}
                  style={{ fontFamily: "Poppins-SemiBold" }}
                >
                  {resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : "Resend Code"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EBF4FF",
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingBottom: 24,
  },
  backCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  brandWordmark: {
    fontFamily: "Poppins-Bold",
    fontSize: 20,
    color: colors.brand.ink,
    marginLeft: 6,
  },
  heading: {
    fontFamily: "Poppins-Bold",
    fontSize: 27,
    lineHeight: 34,
    color: colors.brand.ink,
    marginBottom: 6,
  },
  subheading: {
    fontFamily: "Poppins-Regular",
    fontSize: 14,
    lineHeight: 21,
    color: colors.brand.slate,
  },
  formCard: {
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderRadius: 28,
    borderCurve: "continuous",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    padding: 18,
    ...shadows.raised,
  },
});
