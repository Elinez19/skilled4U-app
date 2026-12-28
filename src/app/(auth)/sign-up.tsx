import { GlossyBackdrop, GlossyButton } from "@/components/motion";
import { colors, gradients, shadows } from "@/constants/theme";
import {
  resolvePostAuthRoute,
  useGoogleOAuth,
  useRegisterMutation,
} from "@/hooks/useAuth";
import { extractZodErrors, signUpSchema } from "@/lib/validators/auth";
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
import { ModalSelector } from "../../components/ModalSelector";
import { OAuthButton } from "../../components/OAuthButton";
import { images } from "../../constants/images";

const COUNTRIES = [
  { label: "Nigeria", value: "NG", subLabel: "+234" },
  { label: "United States", value: "US", subLabel: "+1" },
  { label: "United Kingdom", value: "GB", subLabel: "+44" },
  { label: "Canada", value: "CA", subLabel: "+1" },
  { label: "India", value: "IN", subLabel: "+91" },
  { label: "Trinidad and Tobago", value: "TT", subLabel: "+1868" },
];

export default function SignUpScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const params = useLocalSearchParams<{ role?: string }>();

  const [role, setRole] = useState<"customer" | "artisan">(
    params.role === "artisan" ? "artisan" : "customer"
  );
  const [fullName, setFullName] = useState("");
  const [phoneCode, setPhoneCode] = useState("+234");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showCountryModal, setShowCountryModal] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    phoneNumber?: string;
    password?: string;
  }>({});

  const registerMutation = useRegisterMutation();
  const googleOAuth = useGoogleOAuth();
  const isSubmitting = registerMutation.isPending || googleOAuth.isPending;

  const handleGoogleSignUp = async () => {
    try {
      const result = await googleOAuth.mutateAsync({ role });
      if (result.cancelled || !result.session) {
        Toast.show({
          type: "info",
          text1: "Google Sign-Up Cancelled",
          text2: "You closed the Google sign-in window.",
        });
        return;
      }

      Toast.show({
        type: "success",
        text1: "Welcome to Skilled4U!",
        text2: `Signed in as ${result.session.user.name}`,
      });
      showIsland({
        title: "Welcome to Skilled4U!",
        subtitle: `Signed in as ${result.session.user.name}`,
        tone: "success",
      });
      router.replace(resolvePostAuthRoute(result.session) as any);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not sign up with Google";
      if (/role mismatch|different role/i.test(message)) {
        const otherRole = role === "artisan" ? "customer" : "artisan";
        const otherLabel = otherRole === "artisan" ? "Artisan" : "Client";
        Alert.alert(
          "Account Registered Under Different Role",
          `${message}\n\nEach email on Skilled4U is strictly bound to one role. Switch to ${otherLabel} sign-in or choose another Google account.`,
          [
            { text: "Use Another Account", style: "cancel" },
            {
              text: `Switch to ${otherLabel}`,
              onPress: () => router.replace(`/(auth)/sign-in?role=${otherRole}`),
            },
          ]
        );
      }
      Toast.show({
        type: "error",
        text1: "Google Sign-Up Failed",
        text2: message,
      });
      showIsland({
        title: "Google Sign-Up Failed",
        subtitle: message,
        tone: "warning",
      });
    }
  };

  const handleSignUp = async () => {
    const parsed = signUpSchema.safeParse({
      fullName,
      email,
      phoneNumber,
      password,
    });

    if (!parsed.success) {
      const { fieldErrors: nextErrors, firstMessage } = extractZodErrors<
        "fullName" | "email" | "phoneNumber" | "password"
      >(parsed.error);
      setFieldErrors(nextErrors);
      Toast.show({
        type: "error",
        text1: "Check Your Details",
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
    const {
      fullName: cleanName,
      email: cleanEmail,
      phoneNumber: cleanPhone,
      password: validPassword,
    } = parsed.data;
    const formattedPhone = cleanPhone ? `${phoneCode}${cleanPhone}` : undefined;

    try {
      await registerMutation.mutateAsync({
        name: cleanName,
        email: cleanEmail,
        password: validPassword,
        role: role === "artisan" ? "artisan" : "client",
        phone: formattedPhone,
      });

      await AsyncStorage.setItem(
        "skilled4u_user_draft",
        JSON.stringify({
          fullName: cleanName,
          email: cleanEmail,
          phoneCode,
          phoneNumber: cleanPhone,
          formattedPhone: formattedPhone || "",
          role,
        })
      ).catch(() => {});

      const nextUrl = `/(auth)/verify-otp?role=${role}&fullName=${encodeURIComponent(
        cleanName
      )}&email=${encodeURIComponent(cleanEmail)}&phoneCode=${encodeURIComponent(
        phoneCode
      )}&phoneNumber=${encodeURIComponent(cleanPhone)}`;

      Toast.show({
        type: "success",
        text1: "Account Created!",
        text2: "Enter the 6-digit verification code sent to your email.",
      });
      showIsland({
        title: "Check Your Email",
        subtitle: "Enter the 6-digit verification code we just sent",
        tone: "success",
      });

      router.replace(nextUrl as any);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not create your account";
      Toast.show({
        type: "error",
        text1: "Registration Failed",
        text2: message,
      });
      showIsland({
        title: "Registration Failed",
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
          <View className="flex-row items-center justify-between mb-5 pt-2">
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

          <View className="mb-4">
            <Text style={styles.heading}>
              {role === "artisan"
                ? "Create Artisan Account"
                : "Create Your Account"}
            </Text>
            <Text style={styles.subheading}>
              {role === "artisan"
                ? "Enter your details once. Next, choose your craft, coverage area, and skills."
                : "Enter your details once. Next, confirm your service location."}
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

          {/* Glossy Form Container */}
          <View style={styles.formCard}>
            <InputField
              label="Full Name"
              placeholder="e.g. Elijah Ndenwa"
              value={fullName}
              onChangeText={(val) => {
                setFullName(val);
                if (fieldErrors.fullName) {
                  setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                }
              }}
              error={fieldErrors.fullName}
              autoCapitalize="words"
              leftIcon="person-outline"
            />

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

            <View className="mb-4">
              <Text
                className="text-[13.5px] text-[#071A38] mb-1.5"
                style={{ fontFamily: "Poppins-SemiBold" }}
              >
                Phone Number
              </Text>
              <View className="flex-row items-center">
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setShowCountryModal(true)}
                  className="flex-row items-center justify-center border border-[#D8E8FF] rounded-2xl bg-white px-3.5 h-14 mr-2.5"
                >
                  <Text
                    className="text-[14px] text-[#071A38] mr-1"
                    style={{ fontFamily: "Poppins-SemiBold" }}
                  >
                    {phoneCode}
                  </Text>
                  <Ionicons name="chevron-down" size={15} color={colors.brand.royal} />
                </TouchableOpacity>

                <View className="flex-1">
                  <InputField
                    placeholder="812 345 6789"
                    value={phoneNumber}
                    onChangeText={(val) => {
                      setPhoneNumber(val);
                      if (fieldErrors.phoneNumber) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          phoneNumber: undefined,
                        }));
                      }
                    }}
                    keyboardType="phone-pad"
                    className="mb-0"
                  />
                </View>
              </View>
              {fieldErrors.phoneNumber ? (
                <Text
                  className="text-[12px] text-[#DC2626] mt-1 ml-1"
                  style={{ fontFamily: "Poppins-Medium" }}
                >
                  {fieldErrors.phoneNumber}
                </Text>
              ) : null}
            </View>

            <InputField
              label="Password"
              placeholder="Create a password (min 8 chars)"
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
            />

            <GlossyButton
              title="Continue"
              variant="blue"
              rightIcon="chevron-forward"
              onPress={handleSignUp}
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
            onPress={handleGoogleSignUp}
            disabled={isSubmitting}
            className="mb-5"
          />

          <View className="flex-row justify-center mt-auto mb-2">
            <Text
              className="text-[14px] text-[#567299]"
              style={{ fontFamily: "Poppins-Regular" }}
            >
              Already have an account?{" "}
            </Text>
            <TouchableOpacity
              onPress={() => router.push(`/(auth)/sign-in?role=${role}`)}
            >
              <Text
                className="text-[14px] text-[#1664F6]"
                style={{ fontFamily: "Poppins-SemiBold" }}
              >
                Sign In
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ModalSelector
        visible={showCountryModal}
        onClose={() => setShowCountryModal(false)}
        title="Select Country"
        searchPlaceholder="Search Country"
        options={COUNTRIES}
        onSelect={(val) => {
          const selected = COUNTRIES.find((c) => c.value === val);
          if (selected) {
            setPhoneCode(selected.subLabel);
          }
        }}
      />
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
    fontSize: 25,
    lineHeight: 32,
    color: colors.brand.ink,
    marginBottom: 4,
  },
  subheading: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.brand.slate,
  },
  roleSwitcher: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.88)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 5,
    marginBottom: 18,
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
