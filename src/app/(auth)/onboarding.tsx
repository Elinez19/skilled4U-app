import {
  CelebrationBurst,
  GlossyBackdrop,
  GlossyButton,
  StoryProgressBar,
} from "@/components/motion";
import { images } from "@/constants/images";
import { colors, gradients, shadows } from "@/constants/theme";
import {
  CUSTOMER_ONBOARDING_SERVICES,
  OnboardingServiceItem,
} from "@/data/categories";
import { resolvePostAuthRoute, useAuthSession } from "@/hooks/useAuth";
import { getAuthHistory } from "@/lib/authHistory";
import { triggerLightHaptic, triggerSelectionHaptic } from "@/motion/haptics";
import { playMotionSound } from "@/motion/sounds";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

const { width, height } = Dimensions.get("window");

const CUSTOMER_SLIDES = [
  {
    id: "discover",
    title: "Meet Verified Pros",
    subtitle: "Vetted artisans ready near you.",
    image: images.onboardingHeroArtisan,
    cta: "Continue",
  },
  {
    id: "track",
    title: "Track Live Arrival",
    subtitle: "Real-time GPS & secure escrow.",
    image: images.onboardingHeroVerified,
    cta: "Continue",
  },
  {
    id: "celebrate",
    title: "Quality Guaranteed",
    subtitle: "Rated work, every single time.",
    image: images.onboardingHeroTools,
    cta: "Choose services",
  },
];

export default function OnboardingScreen() {
  const params = useLocalSearchParams<{ role?: string; step?: string }>();
  const { data: session, isLoading: isSessionLoading } = useAuthSession();
  const [checkedHistory, setCheckedHistory] = useState(false);
  const [role, setRole] = useState<"customer" | "artisan">(
    params.role === "artisan" ? "artisan" : "customer"
  );

  // 0, 1, 2 = Hero Story Slides | 3 = Choose Service Grid
  const [stepIndex, setStepIndex] = useState<number>(
    params.step === "services" ? 3 : 0
  );
  const [serviceSearch, setServiceSearch] = useState("");
  const [selectedServices, setSelectedServices] = useState<string[]>([
    "plumbing",
  ]);
  const [celebrateTick, setCelebrateTick] = useState(0);

  useEffect(() => {
    let active = true;
    const guardOnboarding = async () => {
      if (isSessionLoading) return;

      if (session?.user) {
        router.replace(resolvePostAuthRoute(session) as any);
        return;
      }

      const history = await getAuthHistory();
      if (!active) return;

      if (history.hasAuthenticated) {
        router.replace(`/(auth)/sign-in?role=${history.lastRole}` as any);
        return;
      }

      setCheckedHistory(true);
    };

    guardOnboarding();
    return () => {
      active = false;
    };
  }, [isSessionLoading, session]);

  useEffect(() => {
    if (stepIndex === 2) {
      setCelebrateTick((t) => t + 1);
    }
  }, [stepIndex]);

  const goToStep = useCallback((next: number) => {
    playMotionSound("whoosh");
    setStepIndex(next);
  }, []);

  const toggleService = (id: string) => {
    triggerSelectionHaptic();
    playMotionSound("tap");
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBack = () => {
    triggerLightHaptic();
    playMotionSound("tap");
    if (role === "customer" && stepIndex > 0) {
      setStepIndex((prev) => prev - 1);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleCustomerServiceContinue = async () => {
    try {
      await AsyncStorage.setItem(
        "selectedCustomerServices",
        JSON.stringify(selectedServices)
      );
    } catch {
      // ignore storage errors
    }
    playMotionSound("confirm");
    router.push("/(auth)/sign-up?role=customer");
  };

  const renderServiceIcon = (
    item: OnboardingServiceItem,
    isSelected: boolean
  ) => {
    const iconColor = isSelected ? "#FFFFFF" : colors.brand.royal;
    if (item.iconFamily === "MaterialCommunityIcons") {
      return (
        <MaterialCommunityIcons
          name={item.iconName as any}
          size={19}
          color={iconColor}
        />
      );
    }
    return <Ionicons name={item.iconName as any} size={19} color={iconColor} />;
  };

  if (!checkedHistory) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <GlossyBackdrop variant="onboarding" />
      </SafeAreaView>
    );
  }

  // ==========================================================
  // ARTISAN WELCOME (Pure Glossy Gradient + Big Bold Transparent Art)
  // ==========================================================
  if (role === "artisan") {
    return (
      <SafeAreaView style={styles.safeArea}>
        <GlossyBackdrop variant="onboarding" />

        <View style={styles.screenPad}>
          {/* Top Instagram-style single active bar + back/switch row */}
          <View>
            <StoryProgressBar totalSteps={2} currentStep={0} />
            <View style={styles.topControlsRow}>
              <Pressable onPress={handleBack} style={styles.backCircle}>
                <Ionicons
                  name="chevron-back"
                  size={20}
                  color={colors.brand.ink}
                />
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  playMotionSound("tap");
                  setRole("customer");
                }}
                style={styles.skipPill}
              >
                <Text style={styles.skipPillText}>Client</Text>
              </Pressable>
            </View>
          </View>

          {/* Big & Bold Transparent Hero */}
          <Animated.View
            entering={FadeInDown.duration(320)}
            style={styles.heroStage}
          >
            <Image
              source={images.onboardingHeroArtisan}
              style={styles.bigHeroImage}
              resizeMode="contain"
            />
          </Animated.View>

          {/* Minimal Copy + Matching Glossy Blue & White CTAs */}
          <View>
            <Text style={styles.slideTitle}>Earn With Your Craft</Text>
            <Text style={styles.slideSubtitle}>
              Nearby jobs & instant payouts.
            </Text>

            <GlossyButton
              title="Get started"
              variant="blue"
              rightIcon="chevron-forward"
              onPress={() => router.push("/(auth)/sign-up?role=artisan")}
              style={{ marginBottom: 12 }}
            />

            <GlossyButton
              title="I already have an account"
              variant="whiteBlue"
              onPress={() => router.push("/(auth)/sign-in?role=artisan")}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ==========================================================
  // STEP 4: CHOOSE SERVICE GRID (Instagram Top Progress + Minimal Copy)
  // ==========================================================
  if (stepIndex === 3) {
    const filteredServices = CUSTOMER_ONBOARDING_SERVICES.filter(
      (s) =>
        s.id !== "more" &&
        s.title.toLowerCase().includes(serviceSearch.toLowerCase())
    );

    return (
      <SafeAreaView style={styles.safeArea}>
        <GlossyBackdrop variant="onboarding" />

        <View style={styles.screenPad}>
          {/* Instagram-Style Top Progress Indicator Lines */}
          <View>
            <StoryProgressBar
              totalSteps={4}
              currentStep={3}
              onSelectStep={goToStep}
            />

            <View style={styles.topControlsRow}>
              <Pressable onPress={handleBack} style={styles.backCircle}>
                <Ionicons
                  name="chevron-back"
                  size={20}
                  color={colors.brand.ink}
                />
              </Pressable>

              <Text style={styles.chooseTitleInline}>What do you need?</Text>

              <View style={{ width: 40 }} />
            </View>

            {/* Clean Glossy Search Pill */}
            <View style={styles.searchPill}>
              <Ionicons
                name="search-outline"
                size={18}
                color={colors.brand.slate}
              />
              <TextInput
                value={serviceSearch}
                onChangeText={setServiceSearch}
                placeholder="Search services..."
                placeholderTextColor="#89A3C4"
                className="flex-1 ml-2.5 text-[14px] text-[#071A38] h-full"
                style={{ fontFamily: "Poppins-Regular" }}
              />
              {serviceSearch.length > 0 ? (
                <Pressable onPress={() => setServiceSearch("")}>
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={colors.brand.muted}
                  />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* 2-Column Glossy Service Cards */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.twoColScroll}
          >
            <View className="flex-row flex-wrap justify-between">
              {filteredServices.map((item) => {
                const isSelected = selectedServices.includes(item.id);
                const cleanTitle = item.title.replace("\n", " ");

                return (
                  <Pressable
                    key={item.id}
                    onPress={() => toggleService(item.id)}
                    style={[
                      styles.servicePillCard,
                      isSelected
                        ? styles.servicePillSelected
                        : styles.servicePillIdle,
                    ]}
                  >
                    <LinearGradient
                      colors={
                        isSelected
                          ? [...gradients.glossyBlue]
                          : ["#EDF5FF", "#DCEBFF"]
                      }
                      style={styles.serviceOrbIcon}
                    >
                      {renderServiceIcon(item, isSelected)}
                    </LinearGradient>

                    <Text style={styles.servicePillTitle} numberOfLines={1}>
                      {cleanTitle}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View className="pt-3">
            <GlossyButton
              title={`Continue (${Math.max(1, selectedServices.length)})`}
              variant="blue"
              rightIcon="chevron-forward"
              onPress={handleCustomerServiceContinue}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ==========================================================
  // STEPS 1–3: INSTAGRAM-STYLE PROGRESS + BIG BOLD TRANSPARENT HERO
  // ==========================================================
  const activeSlide = CUSTOMER_SLIDES[stepIndex] ?? CUSTOMER_SLIDES[0];

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlossyBackdrop variant="onboarding" />

      <View style={styles.screenPad}>
        {/* Instagram-Style Top Progress Indicator Lines */}
        <View>
          <StoryProgressBar
            totalSteps={4}
            currentStep={stepIndex}
            autoAdvanceMs={4800}
            onAutoAdvance={() => goToStep(stepIndex + 1)}
            onSelectStep={goToStep}
          />

          <View style={styles.topControlsRow}>
            <Pressable onPress={handleBack} style={styles.backCircle}>
              <Ionicons
                name="chevron-back"
                size={20}
                color={colors.brand.ink}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                goToStep(3);
              }}
              style={styles.skipPill}
            >
              <Text style={styles.skipPillText}>Skip</Text>
            </Pressable>
          </View>
        </View>

        {/* Big & Bold Transparent Hero Stage */}
        <Animated.View
          key={activeSlide.id}
          entering={FadeIn.duration(260)}
          style={styles.heroStage}
        >
          {stepIndex === 2 ? (
            <CelebrationBurst triggerKey={celebrateTick} />
          ) : null}
          <Image
            source={activeSlide.image}
            style={styles.bigHeroImage}
            resizeMode="contain"
          />
        </Animated.View>

        {/* Minimal Punchy Copy + Glossy Blue CTA */}
        <View>
          <Text style={styles.slideTitle}>{activeSlide.title}</Text>
          <Text style={styles.slideSubtitle}>{activeSlide.subtitle}</Text>

          <GlossyButton
            title={activeSlide.cta}
            variant="blue"
            rightIcon="chevron-forward"
            onPress={() => goToStep(stepIndex + 1)}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#DCEBFF",
  },
  screenPad: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 20,
    justifyContent: "space-between",
  },
  topControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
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
  skipPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.88)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
  },
  skipPillText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
    color: colors.brand.royal,
  },
  heroStage: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginVertical: 6,
  },
  bigHeroImage: {
    width: width * 0.96,
    height: Math.min(height * 0.54, 460),
  },
  slideTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 29,
    lineHeight: 36,
    color: colors.brand.ink,
    textAlign: "center",
    marginBottom: 4,
  },
  slideSubtitle: {
    fontFamily: "Poppins-Regular",
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.brand.slate,
    textAlign: "center",
    marginBottom: 22,
  },
  // Step 4 Service Picker
  chooseTitleInline: {
    fontFamily: "Poppins-Bold",
    fontSize: 20,
    color: colors.brand.ink,
  },
  searchPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    paddingHorizontal: 16,
    height: 48,
    marginTop: 14,
    marginBottom: 14,
    ...shadows.card,
  },
  twoColScroll: {
    paddingBottom: 8,
  },
  servicePillCard: {
    width: "48.2%",
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    borderCurve: "continuous",
    padding: 13,
    marginBottom: 11,
    ...shadows.card,
  },
  servicePillSelected: {
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: colors.brand.royal,
  },
  servicePillIdle: {
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
  },
  serviceOrbIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  servicePillTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.ink,
    flex: 1,
  },
});
