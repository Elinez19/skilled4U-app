import {
  GlossyBackdrop,
  GlossyButton,
  StoryProgressBar,
} from "@/components/motion";
import { images } from "@/constants/images";
import { colors } from "@/constants/theme";
import { resolvePostAuthRoute, useAuthSession } from "@/hooks/useAuth";
import { getAuthHistory } from "@/lib/authHistory";
import { playMotionSound } from "@/motion/sounds";
import { MOTION_CURVES, MOTION_SPRINGS } from "@/motion/tokens";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Dimensions,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

const { width, height } = Dimensions.get("window");

const HERO_SLIDES = [
  {
    id: "artisan",
    image: images.onboardingHeroArtisan,
    headline: "Skilled Hands.\nCloser to You.",
    subtitle: "Trusted local pros in minutes.",
  },
  {
    id: "verified",
    image: images.onboardingHeroVerified,
    headline: "Vetted & Insured\nProfessionals.",
    subtitle: "Background-checked & rated 4.9★.",
  },
  {
    id: "tracking",
    image: images.onboardingHeroTools,
    headline: "Book & Track\nIn Real Time.",
    subtitle: "Live GPS right to your door.",
  },
];

export default function AppLauncherScreen() {
  const router = useRouter();
  const [heroIndex, setHeroIndex] = useState(0);
  const { data: session, isLoading: isSessionLoading } = useAuthSession();
  const [authHistoryReady, setAuthHistoryReady] = useState(false);
  const [shouldShowLauncher, setShouldShowLauncher] = useState(false);

  const heroOpacity = useSharedValue(1);
  const heroScale = useSharedValue(1);

  useEffect(() => {
    let active = true;

    const evaluateEntry = async () => {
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

      setShouldShowLauncher(true);
      setAuthHistoryReady(true);
    };

    evaluateEntry();
    return () => {
      active = false;
    };
  }, [isSessionLoading, router, session]);

  const switchSlide = useCallback(
    (nextIndex: number) => {
      playMotionSound("whoosh");
      heroOpacity.set(
        withTiming(0.25, { duration: 160, easing: MOTION_CURVES.easeOut })
      );
      heroScale.set(
        withTiming(0.95, { duration: 160, easing: MOTION_CURVES.easeOut })
      );
      setTimeout(() => {
        setHeroIndex(nextIndex);
        heroOpacity.set(
          withTiming(1, { duration: 260, easing: MOTION_CURVES.easeOut })
        );
        heroScale.set(withSpring(1, MOTION_SPRINGS.snappy));
      }, 170);
    },
    [heroOpacity, heroScale]
  );

  const handleAutoAdvance = useCallback(() => {
    switchSlide((heroIndex + 1) % HERO_SLIDES.length);
  }, [heroIndex, switchSlide]);

  const heroAnimStyle = useAnimatedStyle(() => ({
    opacity: heroOpacity.get(),
    transform: [{ scale: heroScale.get() }],
  }));

  const currentHero = HERO_SLIDES[heroIndex];

  if (!authHistoryReady || !shouldShowLauncher) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <GlossyBackdrop variant="onboarding" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Pure glossy white & blue gradient — zero background shapes */}
      <GlossyBackdrop variant="onboarding" />

      <View style={styles.container}>
        {/* Instagram-Style Top Progress Indicator Lines */}
        <View style={styles.topSection}>
          <StoryProgressBar
            totalSteps={HERO_SLIDES.length}
            currentStep={heroIndex}
            autoAdvanceMs={4600}
            onAutoAdvance={handleAutoAdvance}
            onSelectStep={switchSlide}
          />

          <View style={styles.brandRow}>
            <Image
              source={images.logoIcon}
              style={styles.brandLogo}
              resizeMode="contain"
            />
            <Text style={styles.brandWordmark}>
              Skilled<Text style={{ color: colors.brand.royal }}>4U</Text>
            </Text>
          </View>
        </View>

        {/* Big & Bold Transparent-Background Hero Image */}
        <Pressable
          onPress={() => switchSlide((heroIndex + 1) % HERO_SLIDES.length)}
          style={styles.heroStage}
        >
          <Animated.View style={[styles.heroImageWrap, heroAnimStyle]}>
            <Image
              source={currentHero.image}
              style={styles.heroImage}
              resizeMode="contain"
            />
          </Animated.View>
        </Pressable>

        {/* Minimal Copy + Matching Glossy Blue & White CTAs */}
        <View style={styles.bottomBlock}>
          <Text style={styles.headline}>{currentHero.headline}</Text>
          <Text style={styles.subtitle}>{currentHero.subtitle}</Text>

          {/* Primary Glossy Blue CTA */}
          <GlossyButton
            title="Get started"
            variant="blue"
            rightIcon="chevron-forward"
            onPress={() =>
              router.push("/(auth)/onboarding?role=customer&step=slides")
            }
            style={{ marginBottom: 12 }}
          />

          {/* Matching Glossy White-and-Blue Artisan CTA (same shape, sheen & hierarchy) */}
          <GlossyButton
            title="Are you a skilled artisan?"
            variant="whiteBlue"
            rightIcon="chevron-forward"
            onPress={() => router.push("/(auth)/onboarding?role=artisan")}
            style={{ marginBottom: 14 }}
          />

          <Pressable
            onPress={() => {
              playMotionSound("tap");
              router.push("/(auth)/sign-in");
            }}
            style={styles.loginRow}
          >
            <Text style={styles.loginMuted}>Already have an account? </Text>
            <Text style={styles.loginLink}>Log In</Text>
          </Pressable>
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
  container: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 16,
    justifyContent: "space-between",
  },
  topSection: {
    gap: 14,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  brandLogo: {
    width: 34,
    height: 34,
    marginRight: 7,
  },
  brandWordmark: {
    fontFamily: "Poppins-Bold",
    fontSize: 24,
    color: colors.brand.ink,
    lineHeight: 30,
  },
  heroStage: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 4,
  },
  heroImageWrap: {
    width: width * 0.94,
    height: Math.min(height * 0.48, 410),
    alignItems: "center",
    justifyContent: "center",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  bottomBlock: {
    width: "100%",
  },
  headline: {
    fontFamily: "Poppins-Bold",
    fontSize: 28,
    lineHeight: 35,
    color: colors.brand.ink,
    textAlign: "center",
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: "Poppins-Regular",
    fontSize: 14,
    lineHeight: 20,
    color: colors.brand.slate,
    textAlign: "center",
    marginBottom: 20,
  },
  loginRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  loginMuted: {
    fontFamily: "Poppins-Regular",
    fontSize: 13.5,
    color: colors.brand.slate,
  },
  loginLink: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13.5,
    color: colors.brand.royal,
  },
});
