import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlossyBackdrop, GlossyButton } from "../components/motion";
import { images } from "../constants/images";
import { useMarketplace } from "../context/MarketplaceContext";
import { useUpdateMeMutation } from "../hooks/useAuth";
import { useDynamicIsland } from "../motion/DynamicIslandContext";

export default function ProfileDetailsScreen() {
  const router = useRouter();
  const { showIsland } = useDynamicIsland();
  const { isAuthenticated, authUser, role: activeRole } = useMarketplace();
  const updateMeMutation = useUpdateMeMutation();

  const [fullName, setFullName] = useState(authUser?.name || "Elijah A.");
  const [email, setEmail] = useState(authUser?.email || "elijah@example.com");
  const [phoneNumber, setPhoneNumber] = useState(
    authUser?.phone?.replace(/^\+234\s*/, "") || "812 345 6789"
  );
  const [address, setAddress] = useState(
    authUser?.address || authUser?.city || "12 Freedom Street, Abuja"
  );
  const [role, setRole] = useState<"customer" | "artisan">(activeRole);

  useFocusEffect(
    useCallback(() => {
      if (authUser) {
        setFullName(authUser.name);
        setEmail(authUser.email);
        if (authUser.phone) {
          setPhoneNumber(authUser.phone.replace(/^\+234\s*/, ""));
        }
        if (authUser.address || authUser.city) {
          setAddress(authUser.address || authUser.city || "");
        }
        setRole(authUser.role === "artisan" ? "artisan" : "customer");
        return;
      }

      const loadDraft = async () => {
        try {
          const raw = await AsyncStorage.getItem("skilled4u_user_draft");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.fullName) setFullName(parsed.fullName);
            if (parsed.email) setEmail(parsed.email);
            if (parsed.phoneNumber) setPhoneNumber(parsed.phoneNumber);
            if (parsed.address) setAddress(parsed.address);
            if (parsed.role === "artisan" || parsed.role === "customer") {
              setRole(parsed.role);
            }
          }
        } catch {
          // ignore
        }
      };
      loadDraft();
    }, [authUser])
  );

  const handleSaveChanges = async () => {
    const cleanName = fullName.trim();
    const cleanAddress = address.trim();
    const formattedPhone = phoneNumber.trim()
      ? phoneNumber.trim().startsWith("+")
        ? phoneNumber.trim()
        : `+234${phoneNumber.trim().replace(/^0/, "")}`
      : undefined;

    try {
      if (isAuthenticated) {
        await updateMeMutation.mutateAsync({
          name: cleanName || undefined,
          phone: formattedPhone,
          address: cleanAddress || undefined,
          city: cleanAddress.split(",").slice(-1)[0]?.trim() || undefined,
        });
      }

      const raw = await AsyncStorage.getItem("skilled4u_user_draft");
      const existing = raw ? JSON.parse(raw) : {};
      await AsyncStorage.setItem(
        "skilled4u_user_draft",
        JSON.stringify({
          ...existing,
          fullName: cleanName || "Elijah A.",
          email: email.trim() || "elijah@example.com",
          phoneNumber: phoneNumber.trim(),
          address: cleanAddress,
        })
      );
      showIsland({
        title: "Profile Saved!",
        subtitle: "Your details have been synced",
        tone: "success",
      });
      router.back();
    } catch (err) {
      showIsland({
        title: "Update Failed",
        subtitle: err instanceof Error ? err.message : "Could not save profile",
        tone: "warning",
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      {/* Header */}
      <View className="flex-row items-center px-5 pt-2 pb-3">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-white border border-[#D6ECFA] items-center justify-center mr-3"
        >
          <Ionicons name="arrow-back" size={20} color="#003B73" />
        </TouchableOpacity>
        <Text
          className="text-[20px] text-[#003B73]"
          style={{ fontFamily: "Poppins-Bold" }}
        >
          Edit Profile
        </Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Avatar Section */}
          <View className="items-center my-4">
            <View className="relative">
              <View className="w-24 h-24 rounded-full overflow-hidden bg-primary-50 border-2 border-primary">
                <Image
                  source={
                    role === "artisan"
                      ? images.artisanEmeka
                      : images.artisanTunde
                  }
                  className="w-full h-full"
                  resizeMode="cover"
                />
              </View>
              <TouchableOpacity
                onPress={() =>
                  showIsland({
                    title: "Profile Photo",
                    subtitle: "Photo verified",
                    tone: "info",
                  })
                }
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#1664F6] border-2 border-white items-center justify-center"
              >
                <Ionicons name="camera" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Form Fields */}
          <View className="mb-4">
            <Text
              className="text-[13.5px] text-[#003B73] mb-1.5"
              style={{ fontFamily: "Poppins-SemiBold" }}
            >
              Full Name
            </Text>
            <View className="bg-white border border-[#DCEFFB] rounded-2xl px-4 h-12 justify-center">
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="e.g. Emeka Okafor"
                placeholderTextColor="#8AA8C4"
                className="text-[14px] text-[#003B73]"
                style={{ fontFamily: "Poppins-Regular" }}
              />
            </View>
          </View>

          <View className="mb-4">
            <Text
              className="text-[13.5px] text-[#003B73] mb-1.5"
              style={{ fontFamily: "Poppins-SemiBold" }}
            >
              Email Address
            </Text>
            <View className="bg-white border border-[#DCEFFB] rounded-2xl px-4 h-12 justify-center">
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="e.g. emeka@example.com"
                placeholderTextColor="#8AA8C4"
                className="text-[14px] text-[#003B73]"
                style={{ fontFamily: "Poppins-Regular" }}
              />
            </View>
          </View>

          <View className="mb-4">
            <Text
              className="text-[13.5px] text-[#003B73] mb-1.5"
              style={{ fontFamily: "Poppins-SemiBold" }}
            >
              Phone Number
            </Text>
            <View className="flex-row">
              <View className="bg-white border border-[#DCEFFB] rounded-2xl px-3.5 h-12 flex-row items-center mr-2.5">
                <Text
                  className="text-[14px] text-[#003B73]"
                  style={{ fontFamily: "Poppins-Medium" }}
                >
                  🇳🇬 +234
                </Text>
              </View>
              <View className="flex-1 bg-white border border-[#DCEFFB] rounded-2xl px-4 h-12 justify-center">
                <TextInput
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  keyboardType="phone-pad"
                  placeholder="812 345 6789"
                  placeholderTextColor="#8AA8C4"
                  className="text-[14px] text-[#003B73]"
                  style={{ fontFamily: "Poppins-Regular" }}
                />
              </View>
            </View>
          </View>

          <View className="mb-6">
            <Text
              className="text-[13.5px] text-[#003B73] mb-1.5"
              style={{ fontFamily: "Poppins-SemiBold" }}
            >
              Address
            </Text>
            <View className="bg-white border border-[#DCEFFB] rounded-2xl px-4 h-12 justify-center">
              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder="e.g. 12 Freedom Street, Abuja"
                placeholderTextColor="#8AA8C4"
                className="text-[14px] text-[#003B73]"
                style={{ fontFamily: "Poppins-Regular" }}
              />
            </View>
          </View>

          <GlossyButton
            title="Save Changes"
            variant="blue"
            rightIcon="checkmark"
            onPress={handleSaveChanges}
            loading={updateMeMutation.isPending}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
});
