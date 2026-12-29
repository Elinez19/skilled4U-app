import { GlossyBackdrop, GlossyButton } from "@/components/motion";
import { colors, gradients, shadows } from "@/constants/theme";
import {
  resolvePostAuthRoute,
  useGoogleOAuth,
  useLoginMutation,
} from "@/hooks/useAuth";
import { extractZodErrors, signInSchema } from "@/lib/validators/auth";
import { useDynamicIsland } from "@/motion/DynamicIslandContext";
import { triggerSelectionHaptic } from "@/motion/haptics";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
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
import { InputField } from "../../components/InputField";
import { OAuthButton } from "../../components/OAuthButton";
import { images } from "../../constants/images";

export default function SignInScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const params = useLocalSearchParams<{ role?: string }>();

  const [role, setRole] = useState<"customer" | "artisan">(
    params.role === "artisan" ? "artisan" : "customer"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  const loginMutation = useLoginMutation();
  const googleOAuth = useGoogleOAuth();
  const isSubmitting = loginMutation.isPending || googleOAuth.isPending;

  const handleGoogleSignIn = async () => {
    try {
      const result = await googleOAuth.mutateAsync({ role });
      if (result.cancelled || !result.session) {
        Toast.show({
          type: "info",
          text1: "Google Sign-In Cancelled",
          text2: "You closed the Google sign-in window.",
        });
        return;
      }

      Toast.show({
        type: "success",
        text1: "Welcome back!",
        text2: `Signed in as ${result.session.user.name}`,
      });
      showIsland({
        title: "Welcome back!",
        subtitle: `Signed in as ${result.session.user.name}`,
        tone: "success",
      });
      router.replace(resolvePostAuthRoute(result.session) as any);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not sign in with Google";
      if (/role mismatch|different role/i.test(message)) {
        const otherRole = role === "artisan" ? "customer" : "artisan";
        const otherLabel = otherRole === "artisan" ? "Artisan" : "Client";
        Alert.alert(
          "Wrong Account Role Selected",
          `${message}\n\nWould you like to switch to the ${otherLabel} tab?`,
          [
            { text: "Use Another Account", style: "cancel" },
            {
              text: `Switch to ${otherLabel}`,
              onPress: () => setRole(otherRole),
            },
          ]
        );
      }
      Toast.show({
        type: "error",
        text1: "Google Sign-In Failed",
        text2: message,
      });
      showIsland({
        title: "Google Sign-In Failed",
        subtitle: message,
        tone: "warning",
      });
    }
  };

  const handleSignIn = async () => {
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const { fieldErrors: nextErrors, firstMessage } = extractZodErrors<
        "email" | "password"
      >(parsed.error);
      setFieldErrors(nextErrors);
      Toast.show({
        type: "error",
        text1: "Invalid Sign-In Details",
        text2: firstMessage,
      });
      showIsland({
        title: "Check Your Details",
        subtitle: firstMessage,
        tone: "warning",
      });
      return;
    }

    setFieldErrors({});
    const { email: cleanEmail, password: validPassword } = parsed.data;

    try {
      const session = await loginMutation.mutateAsync({
        email: cleanEmail,
        password: validPassword,
        portal: role,
      });

      const existingDraftRaw = await AsyncStorage.getItem(
        "skilled4u_user_draft"
      ).catch(() => null);
      const existingDraft = existingDraftRaw ? JSON.parse(existingDraftRaw) : null;
      const preservedLocalAvatar =
        existingDraft?.email &&
        existingDraft.email.toLowerCase() === session.user.email.toLowerCase()
          ? existingDraft.avatar || null
          : null;
      const serverAvatar =
        session.user.image ||
        (session.artisanProfile?.profileImage &&
        !session.artisanProfile.profileImage.endsWith(".svg")
          ? session.artisanProfile.profileImage
          : null);

      await AsyncStorage.setItem(
        "skilled4u_user_draft",
        JSON.stringify({
          fullName: session.user.name,
          email: session.user.email,
          role: session.user.role === "artisan" ? "artisan" : "customer",
          address: session.user.address || session.user.city || "",
          avatar: serverAvatar || preservedLocalAvatar,
        })
      ).catch(() => {});

      const welcomeTitle =
        session.user.role === "artisan"
          ? "Welcome back, Pro!"
          : "Welcome back!";
      Toast.show({
        type: "success",
        text1: welcomeTitle,
        text2: `Signed in as ${session.user.name}`,
      });
      showIsland({
        title: welcomeTitle,
        subtitle: `Signed in as ${session.user.name}`,
        tone: "success",
      });
      router.replace(resolvePostAuthRoute(session) as any);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Please check your email and password";
      Toast.show({
        type: "error",
        text1: "Sign In Failed",
        text2: message,
      });
      showIsland({
        title: "Sign In Failed",
        subtitle: message,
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
          {/* Top Navigation & Brand Header */}
          <View className="flex-row items-center justify-between mb-6 pt-2">
            {router.canGoBack() ? (
              <Pressable
                onPress={() => router.back()}
                style={styles.backCircle}
              >
                <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
              </Pressable>
            ) : (
              <View className="w-10" />
            )}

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

          {/* Heading */}
          <View className="mb-5">
            <Text style={styles.heading}>Welcome back</Text>
            <Text style={styles.subheading}>
              {role === "artisan"
                ? "Sign in to manage your artisan jobs, bookings, and earnings."
                : "Sign in to book trusted local artisans or track your active services."}
            </Text>
          </View>

          {/* Glossy Segmented Role Switcher */}
          <View style={styles.roleSwitcher}>
            {(["customer", "artisan"] as const).map((r) => {
              const active = role === r;
              return (
                <Pressable
                  key={r}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setRole(r);
                  }}
                  style={styles.roleTab}
                >
                  {active ? (
                    <LinearGradient
                      colors={[...gradients.glossyBlue]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : null}
                  <Ionicons
                    name={r === "customer" ? "person-outline" : "construct-outline"}
                    size={16}
                    color={active ? "#FFFFFF" : colors.brand.ink}
                  />
                  <Text
                    style={[
                      styles.roleTabText,
                      { color: active ? "#FFFFFF" : colors.brand.ink },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    maxFontSizeMultiplier={1.15}
                  >
                    {r === "customer" ? "Client" : "Artisan"}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Glossy White Form Card */}
          <View style={styles.formCard}>
            <InputField
              label="Email Address"
              placeholder="e.g. elijah@example.com"
              value={email}
              onChangeText={(val) => {
                setEmail(val);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              error={fieldErrors.email}
              keyboardType="email-address"
              autoCapitalize="none"
              leftIcon="mail-outline"
            />
            <InputField
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={(val) => {
                setPassword(val);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              error={fieldErrors.password}
              secureTextEntry
              leftIcon="lock-closed-outline"
              className="mb-2"
            />

            <View className="flex-row items-center justify-end mb-4">
              <TouchableOpacity
                onPress={() =>
                  router.push(
                    `/(auth)/forgot-password?role=${role}&email=${encodeURIComponent(
                      email.trim()
                    )}` as any
                  )
                }
              >
                <Text
                  className="text-[13px] text-[#1664F6]"
                  style={{ fontFamily: "Poppins-SemiBold" }}
                >
                  Forgot Password?
                </Text>
              </TouchableOpacity>
            </View>

            <GlossyButton
              title="Sign In"
              variant="blue"
              rightIcon="chevron-forward"
              onPress={handleSignIn}
              loading={isSubmitting}
            />
          </View>

          <View className="flex-row items-center my-5">
            <View className="flex-1 h-px bg-[#D8E8FF]" />
            <Text
              className="mx-4 text-[12px] text-[#567299]"
              style={{ fontFamily: "Poppins-Medium" }}
            >
              OR
            </Text>
            <View className="flex-1 h-px bg-[#D8E8FF]" />
          </View>

          <OAuthButton
            provider="google"
            title="Continue with Google"
            onPress={handleGoogleSignIn}
            disabled={isSubmitting}
            className="mb-6"
          />

          <View className="flex-row justify-center mt-auto mb-2">
            <Text
              className="text-[14px] text-[#567299]"
              style={{ fontFamily: "Poppins-Regular" }}
            >
              Don&apos;t have an account?{" "}
            </Text>
            <TouchableOpacity
              onPress={() => router.push(`/(auth)/sign-up?role=${role}`)}
            >
              <Text
                className="text-[14px] text-[#1664F6]"
                style={{ fontFamily: "Poppins-SemiBold" }}
              >
                Sign Up
              </Text>
            </TouchableOpacity>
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
    fontSize: 28,
    lineHeight: 35,
    color: colors.brand.ink,
    marginBottom: 4,
  },
  subheading: {
    fontFamily: "Poppins-Regular",
    fontSize: 14,
    lineHeight: 21,
    color: colors.brand.slate,
  },
  roleSwitcher: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.88)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 5,
    marginBottom: 20,
    ...shadows.card,
  },
  roleTab: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 999,
    overflow: "hidden",
  },
  roleTabText: {
    flexShrink: 1,
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    marginLeft: 6,
    includeFontPadding: false,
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
