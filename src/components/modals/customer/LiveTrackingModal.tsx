import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Image, ImageSourcePropType, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, shadows } from "../../../constants/theme";
import { GlossyButton } from "../../motion/GlossyButton";
import { BaseBottomSheet } from "../common/BaseBottomSheet";

export interface TrackingData {
  id: string;
  artisanName: string;
  artisanTrade: string;
  service: string;
  avatar: ImageSourcePropType;
  status: "Confirmed" | "On the Way" | "Arrived" | "In Progress" | "Completed";
  etaMinutes?: number;
  securityCode?: string;
  address: string;
  price: string;
}

interface LiveTrackingModalProps {
  visible: boolean;
  data: TrackingData | null;
  onClose: () => void;
  onCallArtisan?: (name: string) => void;
  onChatArtisan?: (name: string) => void;
  onRequestCancel?: (bookingId: string) => void;
}

export function LiveTrackingModal({
  visible,
  data,
  onClose,
  onCallArtisan,
  onChatArtisan,
  onRequestCancel,
}: LiveTrackingModalProps) {
  if (!data) return null;

  const steps = [
    { label: "Booked", done: true, current: data.status === "Confirmed" },
    {
      label: "On Way",
      done:
        data.status === "On the Way" ||
        data.status === "Arrived" ||
        data.status === "In Progress",
      current: data.status === "On the Way",
    },
    {
      label: "Arrived",
      done: data.status === "Arrived" || data.status === "In Progress",
      current: data.status === "Arrived",
    },
    {
      label: "Working",
      done: data.status === "In Progress",
      current: data.status === "In Progress",
    },
  ];

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="Live Tracking"
      subtitle={`Tracking ${data.artisanName}`}
      maxHeight="86%"
      footer={
        <View style={styles.footerRow}>
          {onRequestCancel ? (
            <View style={{ flex: 0.42, minWidth: 0 }}>
              <GlossyButton
                title="Cancel"
                variant="whiteBlue"
                size="md"
                onPress={() => onRequestCancel(data.id)}
              />
            </View>
          ) : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <GlossyButton
              title="Message Artisan"
              variant="blue"
              size="md"
              leftIcon="chatbubble-ellipses-outline"
              onPress={() => onChatArtisan?.(data.artisanName)}
            />
          </View>
        </View>
      }
    >
      {/* ETA Banner */}
      <View style={styles.etaBanner}>
        <Text style={styles.etaEyebrow}>ESTIMATED ARRIVAL</Text>
        <Text style={styles.etaValue}>{data.etaMinutes || 8} mins</Text>
        <Text style={styles.etaSub} numberOfLines={2}>
          Artisan is en route to {data.address}
        </Text>
      </View>

      {/* Progress Stepper */}
      <View style={styles.stepperRow}>
        {steps.map((st, idx) => (
          <React.Fragment key={st.label}>
            <View style={styles.stepCol}>
              <View style={[styles.stepCircle, st.done && styles.stepCircleDone]}>
                {st.done ? (
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                ) : (
                  <View style={styles.stepDotIdle} />
                )}
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  st.current && { color: colors.brand.royal, fontFamily: "Poppins-Bold" },
                  st.done && !st.current && { color: colors.brand.ink },
                ]}
              >
                {st.label}
              </Text>
            </View>
            {idx < steps.length - 1 ? (
              <View
                style={[
                  styles.stepConnector,
                  steps[idx + 1].done && { backgroundColor: colors.brand.royal },
                ]}
              />
            ) : null}
          </React.Fragment>
        ))}
      </View>

      {/* Security Handshake PIN */}
      <View style={styles.pinCard}>
        <View style={styles.pinLeft}>
          <View style={styles.pinIconBox}>
            <Ionicons name="key-outline" size={18} color={colors.brand.royal} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.pinTitle}>Arrival Verification Code</Text>
            <Text style={styles.pinSub}>
              Share with artisan only after they arrive
            </Text>
          </View>
        </View>

        <View style={styles.pinBadge}>
          <Text selectable style={styles.pinCode}>
            {data.securityCode || "5842"}
          </Text>
        </View>
      </View>

      {/* Artisan Profile Card */}
      <View style={styles.artisanCard}>
        <View style={styles.artisanLeft}>
          <Image
            source={data.avatar}
            style={styles.artisanAvatar}
            resizeMode="cover"
          />
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={styles.artisanName} numberOfLines={1}>
              {data.artisanName}
            </Text>
            <Text style={styles.artisanTrade}>
              {data.artisanTrade || data.service}
            </Text>
          </View>
        </View>

        <View style={styles.commRow}>
          <Pressable
            onPress={() => onCallArtisan?.(data.artisanName)}
            style={styles.callBtn}
          >
            <Ionicons name="call" size={18} color={colors.brand.royal} />
          </Pressable>
          <Pressable
            onPress={() => onChatArtisan?.(data.artisanName)}
            style={styles.chatBtn}
          >
            <Ionicons name="chatbubble" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  etaBanner: {
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    padding: 18,
    borderRadius: 24,
    borderCurve: "continuous",
    marginBottom: 18,
    alignItems: "center",
  },
  etaEyebrow: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 11,
    letterSpacing: 0.8,
    color: colors.brand.royal,
  },
  etaValue: {
    fontFamily: "Poppins-Bold",
    fontSize: 28,
    color: colors.brand.ink,
    marginVertical: 2,
    fontVariant: ["tabular-nums"],
  },
  etaSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12.5,
    color: colors.brand.slate,
    textAlign: "center",
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
    paddingHorizontal: 6,
  },
  stepCol: {
    alignItems: "center",
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: colors.brand.glassStrokeStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCircleDone: {
    backgroundColor: colors.brand.royal,
    borderColor: colors.brand.royal,
  },
  stepDotIdle: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.brand.glassStrokeStrong,
  },
  stepLabel: {
    fontFamily: "Poppins-Medium",
    fontSize: 11,
    color: colors.brand.muted,
    marginTop: 5,
  },
  stepConnector: {
    flex: 1,
    height: 2,
    backgroundColor: colors.brand.iceTint,
    marginHorizontal: 4,
    marginTop: -16,
  },
  pinCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    borderRadius: 22,
    borderCurve: "continuous",
    padding: 14,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...shadows.card,
  },
  pinLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
  },
  pinIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.brand.iceTint,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  pinTitle: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.ink,
  },
  pinSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 11.5,
    color: colors.brand.slate,
  },
  pinBadge: {
    backgroundColor: colors.brand.royal,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    borderCurve: "continuous",
  },
  pinCode: {
    fontFamily: "Poppins-Bold",
    fontSize: 16,
    letterSpacing: 2.5,
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  artisanCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    borderRadius: 22,
    borderCurve: "continuous",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    ...shadows.card,
  },
  artisanLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
  },
  artisanAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.brand.iceTint,
  },
  artisanName: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 14.5,
    color: colors.brand.ink,
  },
  artisanTrade: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  commRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    alignItems: "center",
    justifyContent: "center",
  },
  chatBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brand.royal,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.blueGlow,
  },
  footerRow: {
    flexDirection: "row",
    gap: 10,
  },
});
