import { GlossyBackdrop, GlossyButton } from "@/components/motion";
import { InputField } from "@/components/InputField";
import { images } from "@/constants/images";
import { colors, shadows } from "@/constants/theme";
import {
  useForgotPasswordMutation,
  useResetPasswordMutation,
} from "@/hooks/useAuth";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const params = useLocalSearchParams<{ role?: string; email?: string }>();
  const role = params.role === "artisan" ? "artisan" : "customer";

  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState(params.email || "");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const forgotMutation = useForgotPasswordMutation();
  const resetMutation = useResetPasswordMutation();

  const handleRequestCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      showIsland({
        title: "Valid Email Required",
        subtitle: "Enter the email address registered on Skilled4U",
        tone: "warning",
      });
      return;
    }

    try {
      await forgotMutation.mutateAsync({
        email: cleanEmail,
        portal: role,
        deliveryMethod: "otp",
      });
      setStep("reset");
      showIsland({
        title: "Reset Code Sent",
        subtitle: `Check ${cleanEmail} for your 6-digit code`,
        tone: "success",
      });
    } catch (err) {
      showIsland({
        title: "Could Not Send Code",
        subtitle: err instanceof Error ? err.message : "Please try again",
        tone: "warning",
      });
    }
  };

  const handleResetPassword = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.replace(/\D/g, "").trim();

    if (cleanOtp.length !== 6) {
      showIsland({
        title: "6-Digit Code Required",
        subtitle: "Enter the 6-digit code sent to your email",
        tone: "warning",
      });
      return;
    }

    if (newPassword.length < 8) {
      showIsland({
        title: "Password Too Short",
        subtitle: "New password must be at least 8 characters",
        tone: "warning",
      });
      return;
    }

    try {
      await resetMutation.mutateAsync({
        email: cleanEmail,
        otp: cleanOtp,
        newPassword,
        portal: role,
      });

      showIsland({
        title: "Password Updated!",
        subtitle: "Sign in with your new password",
        tone: "success",
      });
      router.replace(`/(auth)/sign-in?role=${role}`);
    } catch (err) {
      showIsland({
        title: "Reset Failed",
        subtitle:
          err instanceof Error ? err.message : "Invalid or expired reset code",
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
                if (step === "reset") {
                  setStep("request");
                } else if (router.canGoBack()) {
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
            <Text style={styles.heading}>
              {step === "request" ? "Reset Password" : "Create New Password"}
            </Text>
            <Text style={styles.subheading}>
              {step === "request"
                ? "Enter your account email and we will send a 6-digit recovery code."
                : `Enter the 6-digit code sent to ${email} and choose a new password.`}
            </Text>
          </View>

          <View style={styles.formCard}>
            {step === "request" ? (
              <>
                <InputField
                  label="Email Address"
                  placeholder="e.g. elijah@example.com"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  leftIcon="mail-outline"
                />
                <GlossyButton
                  title="Send Recovery Code"
                  variant="blue"
                  rightIcon="chevron-forward"
                  onPress={handleRequestCode}
                  loading={forgotMutation.isPending}
                />
              </>
            ) : (
              <>
                <InputField
                  label="6-Digit Reset Code"
                  placeholder="e.g. 123456"
                  value={otp}
                  onChangeText={(t) => setOtp(t.replace(/\D/g, "").slice(0, 6))}
                  keyboardType="number-pad"
                  maxLength={6}
                  leftIcon="shield-checkmark-outline"
                />
                <InputField
                  label="New Password"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry
                  leftIcon="lock-closed-outline"
                />
                <GlossyButton
                  title="Update Password"
                  variant="blue"
                  rightIcon="checkmark"
                  onPress={handleResetPassword}
                  loading={resetMutation.isPending}
                />
              </>
            )}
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
