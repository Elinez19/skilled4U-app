import { GlossyBackdrop, GlossyButton, GlossyCard } from "@/components/motion";
import { colors, gradients, shadows } from "@/constants/theme";
import { ARTISAN_JOB_REQUESTS, ARTISANS } from "@/data/artisans";
import { useSavedItems } from "@/hooks/useSavedItems";
import { triggerLightHaptic, triggerSelectionHaptic } from "@/motion/haptics";
import { playMotionSound } from "@/motion/sounds";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function SavedItemsScreen() {
  const router = useRouter();
  const {
    savedArtisanIds,
    savedJobIds,
    toggleSavedArtisan,
    toggleSavedJob,
  } = useSavedItems();
  const [tab, setTab] = useState<"artisans" | "jobs">("artisans");

  const savedArtisans = ARTISANS.filter((a) => savedArtisanIds.includes(a.id));
  const savedJobs = ARTISAN_JOB_REQUESTS.filter((j) =>
    savedJobIds.includes(j.id)
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <GlossyBackdrop variant="app" />

      <View style={styles.header}>
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            playMotionSound("tap");
            router.back();
          }}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={20} color={colors.brand.ink} />
        </Pressable>

        <Text style={styles.title}>Saved & Favorites</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Segmented Switcher */}
      <View className="px-5 mb-4">
        <View style={styles.segmentWrap}>
          {(
            [
              { id: "artisans", label: `Artisans (${savedArtisans.length})` },
              { id: "jobs", label: `Services (${savedJobs.length})` },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  triggerSelectionHaptic();
                  playMotionSound("tick");
                  setTab(item.id);
                }}
                style={styles.segBtn}
              >
                {active ? (
                  <LinearGradient
                    colors={[...gradients.glossyBlue]}
                    style={StyleSheet.absoluteFill}
                  />
                ) : null}
                <Text
                  style={[
                    styles.segText,
                    { color: active ? "#FFFFFF" : colors.brand.ink },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {tab === "artisans" ? (
          savedArtisans.length === 0 ? (
            <GlossyCard variant="white" contentStyle={styles.emptyCard}>
              <Ionicons name="heart-outline" size={34} color={colors.brand.royal} />
              <Text style={styles.emptyTitle}>No saved artisans yet</Text>
              <Text style={styles.emptySub}>
                Tap the heart icon on any artisan card to bookmark them here.
              </Text>
              <GlossyButton
                title="Explore Nearby Pros"
                variant="blue"
                size="md"
                onPress={() => router.push("/explore" as any)}
                style={{ marginTop: 14 }}
              />
            </GlossyCard>
          ) : (
            savedArtisans.map((artisan) => (
              <GlossyCard
                key={artisan.id}
                variant="white"
                borderRadius={24}
                onPress={() => router.push(`/artisan/${artisan.id}` as any)}
                style={{ marginBottom: 12 }}
                contentStyle={styles.rowCard}
              >
                <Image
                  source={artisan.avatarSource}
                  style={styles.avatar}
                  resizeMode="cover"
                />
                <View className="flex-1 ml-3.5 mr-2">
                  <Text style={styles.itemTitle}>{artisan.name}</Text>
                  <Text style={styles.itemSub}>
                    {artisan.trade} • {artisan.distance}
                  </Text>
                  <Text style={styles.itemPrice}>
                    {artisan.hourlyRate} • ★ {artisan.rating}
                  </Text>
                </View>

                <Pressable
                  onPress={() => toggleSavedArtisan(artisan.id)}
                  hitSlop={8}
                  style={styles.heartBtn}
                >
                  <Ionicons name="heart" size={19} color={colors.brand.royal} />
                </Pressable>
              </GlossyCard>
            ))
          )
        ) : savedJobs.length === 0 ? (
          <GlossyCard variant="white" contentStyle={styles.emptyCard}>
            <Ionicons
              name="bookmark-outline"
              size={34}
              color={colors.brand.royal}
            />
            <Text style={styles.emptyTitle}>No bookmarked services</Text>
            <Text style={styles.emptySub}>
              Bookmark recommended jobs or services to access them quickly.
            </Text>
          </GlossyCard>
        ) : (
          savedJobs.map((job) => (
            <GlossyCard
              key={job.id}
              variant="white"
              borderRadius={24}
              onPress={() => router.push(`/job/${job.id}` as any)}
              style={{ marginBottom: 12 }}
              contentStyle={styles.rowCard}
            >
              <Image
                source={job.image}
                style={styles.avatar}
                resizeMode="cover"
              />
              <View className="flex-1 ml-3.5 mr-2">
                <Text style={styles.itemTitle}>{job.title}</Text>
                <Text style={styles.itemSub}>
                  {job.client.name} • {job.distance}
                </Text>
                <Text style={styles.itemPrice}>{job.budget}</Text>
              </View>

              <Pressable
                onPress={() => toggleSavedJob(job.id)}
                hitSlop={8}
                style={styles.heartBtn}
              >
                <Ionicons name="bookmark" size={18} color={colors.brand.royal} />
              </Pressable>
            </GlossyCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#E4F0FF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  title: {
    fontFamily: "Poppins-Bold",
    fontSize: 19,
    color: colors.brand.ink,
  },
  segmentWrap: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand.iceBorder,
    padding: 4,
    ...shadows.card,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: "center",
    overflow: "hidden",
  },
  segText: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 12.5,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 32,
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
  },
  itemTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 15,
    color: colors.brand.ink,
  },
  itemSub: {
    fontFamily: "Poppins-Regular",
    fontSize: 12,
    color: colors.brand.slate,
  },
  itemPrice: {
    fontFamily: "Poppins-SemiBold",
    fontSize: 13,
    color: colors.brand.royal,
    marginTop: 2,
  },
  heartBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.iceBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: {
    alignItems: "center",
    padding: 28,
  },
  emptyTitle: {
    fontFamily: "Poppins-Bold",
    fontSize: 17,
    color: colors.brand.ink,
    marginTop: 10,
  },
  emptySub: {
    fontFamily: "Poppins-Regular",
    fontSize: 13,
    color: colors.brand.slate,
    textAlign: "center",
    marginTop: 4,
  },
});
