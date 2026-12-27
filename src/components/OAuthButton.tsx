import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Image, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { images } from "../constants/images";
import { colors, shadows } from "../constants/theme";
import { triggerLightHaptic } from "../motion/haptics";
import { playMotionSound } from "../motion/sounds";
import { MOTION_CURVES, MOTION_DURATION } from "../motion/tokens";

interface OAuthButtonProps {
  provider: "google" | "apple";
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  className?: string;
  style?: StyleProp<ViewStyle>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Matching glossy white-and-blue gradient OAuth pill button (identical craft to GlossyButton whiteBlue).
export function OAuthButton({
  provider,
  title,
  onPress,
  disabled = false,
  className,
  style,
}: OAuthButtonProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const iconName = provider === "google" ? "logo-google" : "logo-apple";

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPressIn={() => {
        if (!disabled && !reducedMotion) {
          scale.set(
            withTiming(0.97, {
              duration: MOTION_DURATION.press,
              easing: MOTION_CURVES.easeOut,
            })
          );
        }
      }}
      onPressOut={() => {
        scale.set(
          withTiming(1, {
            duration: MOTION_DURATION.micro,
            easing: MOTION_CURVES.easeOut,
          })
        );
      }}
      onPress={() => {
        if (disabled) return;
        triggerLightHaptic();
        playMotionSound("tap");
        onPress?.();
      }}
      className={className}
      style={[
        styles.btn,
        { opacity: disabled ? 0.55 : 1 },
        animStyle,
        style,
      ]}
    >
      <LinearGradient
        colors={["#FFFFFF", "#EDF5FF", "#D8E9FF"]}
        start={{ x: 0.12, y: 0 }}
        end={{ x: 0.88, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["rgba(255,255,255,0.94)", "rgba(255,255,255,0.06)"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        pointerEvents="none"
        style={styles.specularSheen}
      />

      <View style={styles.innerRow}>
        {provider === "google" ? (
          <Image
            source={images.googleIcon}
            style={{ width: 21, height: 21 }}
            resizeMode="contain"
          />
        ) : (
          <Ionicons name={iconName} size={21} color={colors.brand.royal} />
        )}
        <Text style={styles.label}>{title}</Text>
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 56,
    width: "100%",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "#9AC4FF",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    paddingHorizontal: 22,
    ...shadows.card,
  },
  specularSheen: {
    position: "absolute",
    top: 0,
    left: 12,
    right: 12,
    height: "48%",
    borderBottomLeftRadius: 999,
    borderBottomRightRadius: 999,
  },
  innerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 15.5,
    color: colors.brand.royal,
    marginLeft: 10,
  },
});
