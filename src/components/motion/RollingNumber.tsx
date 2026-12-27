import React, { useEffect } from "react";
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { colors } from "../../constants/theme";
import { MOTION_SPRINGS } from "../../motion/tokens";

interface RollingNumberProps {
  value: string; // e.g. "₦25,000", "12 mins", "4.9★", "98%"
  fontSize?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  suffix?: string;
  suffixSize?: number;
}

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

function DigitReel({
  digit,
  height,
  fontSize,
  color,
  textStyle,
  index,
}: {
  digit: number;
  height: number;
  fontSize: number;
  color: string;
  textStyle?: StyleProp<TextStyle>;
  index: number;
}) {
  const reducedMotion = useReducedMotion();
  const translateY = useSharedValue(-digit * height);

  useEffect(() => {
    const target = -digit * height;
    if (reducedMotion) {
      translateY.set(target);
      return;
    }
    translateY.set(
      withSpring(target, {
        ...MOTION_SPRINGS.bouncy,
        duration: 420 + Math.min(index, 6) * 35,
      })
    );
  }, [digit, height, index, reducedMotion, translateY]);

  const reelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  return (
    <View style={{ height, overflow: "hidden" }}>
      <Animated.View style={reelStyle}>
        {DIGITS.map((d) => (
          <View
            key={d}
            style={{
              height,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text
              style={[
                styles.digitText,
                {
                  fontSize,
                  lineHeight: height,
                  color,
                },
                textStyle,
              ]}
            >
              {d}
            </Text>
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

// Vertical odometer digit roller inspired by the hero balance switcher in the reference video (00:01–00:04).
export function RollingNumber({
  value,
  fontSize = 44,
  color = colors.brand.ink,
  style,
  textStyle,
  suffix,
  suffixSize,
}: RollingNumberProps) {
  const lineHeight = Math.round(fontSize * 1.18);
  const chars = value.split("");

  return (
    <View style={[styles.row, style]}>
      {chars.map((char, idx) => {
        const parsed = Number(char);
        const isDigit = char >= "0" && char <= "9" && !Number.isNaN(parsed);

        if (!isDigit) {
          return (
            <View
              key={`static-${idx}-${char}`}
              style={{ height: lineHeight, justifyContent: "center" }}
            >
              <Text
                style={[
                  styles.digitText,
                  {
                    fontSize: char === "₦" ? Math.round(fontSize * 0.82) : fontSize,
                    lineHeight,
                    color,
                  },
                  textStyle,
                ]}
              >
                {char}
              </Text>
            </View>
          );
        }

        return (
          <DigitReel
            key={`digit-${idx}`}
            digit={parsed}
            height={lineHeight}
            fontSize={fontSize}
            color={color}
            textStyle={textStyle}
            index={idx}
          />
        );
      })}
      {suffix ? (
        <Text
          style={[
            styles.suffixText,
            {
              fontSize: suffixSize ?? Math.round(fontSize * 0.36),
              color: colors.brand.slate,
            },
          ]}
        >
          {" "}
          {suffix}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  digitText: {
    fontFamily: "Poppins-Bold",
    fontVariant: ["tabular-nums"],
  },
  suffixText: {
    fontFamily: "Poppins-SemiBold",
  },
});
