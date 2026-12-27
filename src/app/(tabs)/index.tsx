import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ArtisanHomeView } from "../../components/home/ArtisanHomeView";
import { CustomerHomeView } from "../../components/home/CustomerHomeView";
import {
  AddressSelectionModal,
  LocationPermissionModal,
  ServiceSelectionModal,
} from "../../components/modals";
import { GlossyBackdrop } from "../../components/motion";
import { useMarketplace } from "../../context/MarketplaceContext";
import { Category } from "../../data/categories";

export default function TabsIndex() {
  const params = useLocalSearchParams<{ role?: string }>();
  const {
    role,
    setRole,
    userName,
    savedAddress,
    setSavedAddress,
    coords,
    setCoords,
    refreshMarketplace,
  } = useMarketplace();

  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshMarketplace();
    } finally {
      setRefreshing(false);
    }
  }, [refreshMarketplace]);

  const [selectedCategory, setSelectedCategory] = useState<Category | null>(
    null
  );
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isLocationModalVisible, setIsLocationModalVisible] = useState(false);
  const [isAddressModalVisible, setIsAddressModalVisible] = useState(false);

  useEffect(() => {
    if (params.role === "artisan" || params.role === "customer") {
      setRole(params.role);
    }
  }, [params.role, setRole]);

  const handleSwitchRole = (nextRole: "customer" | "artisan") => {
    setRole(nextRole);
  };

  const handleCoordsChange = (lat: number, lon: number) => {
    setCoords({ lat, lon });
  };

  const handleCategoryPress = (category: Category) => {
    setSelectedCategory(category);
    setIsModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GlossyBackdrop variant="app" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#1664F6"
            colors={["#1664F6"]}
          />
        }
      >
        {role === "artisan" ? (
          <ArtisanHomeView
            artisanName={userName}
            locationTitle={savedAddress}
            onEditLocation={() => setIsAddressModalVisible(true)}
            onSwitchRole={handleSwitchRole}
          />
        ) : (
          <CustomerHomeView
            customerName={userName}
            locationTitle={savedAddress}
            coords={coords}
            onCoordsChange={handleCoordsChange}
            onEditLocation={() => setIsAddressModalVisible(true)}
            onCategoryPress={handleCategoryPress}
            onSwitchRole={handleSwitchRole}
          />
        )}
      </ScrollView>

      <ServiceSelectionModal
        visible={isModalVisible}
        category={selectedCategory}
        onClose={() => setIsModalVisible(false)}
        onProceed={() => {
          setIsModalVisible(false);
        }}
      />

      <LocationPermissionModal
        visible={isLocationModalVisible}
        onRequestPermission={() => {
          setIsLocationModalVisible(false);
          setIsAddressModalVisible(true);
        }}
        onSkip={() => setIsLocationModalVisible(false)}
      />

      <AddressSelectionModal
        visible={isAddressModalVisible}
        role={role}
        onClose={() => setIsAddressModalVisible(false)}
        onAddressConfirmed={(addr) => {
          setSavedAddress(addr.address);
          setCoords({ lat: addr.latitude, lon: addr.longitude });
          setIsAddressModalVisible(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 112,
  },
});
