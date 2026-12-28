import fs from "node:fs";
import path from "node:path";

const localGoogleServicesPath = path.resolve(process.cwd(), "google-services.json");
const googleServicesFile =
  process.env.GOOGLE_SERVICES_JSON ||
  (fs.existsSync(localGoogleServicesPath) ? "./google-services.json" : undefined);

export default {
  expo: {
    name: "Skilled4U",
    slug: "skilled4u-app",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "skilled4uapp",
    userInterfaceStyle: "automatic",
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.elinez.skilled4uapp",
      infoPlist: {
        CADisableMinimumFrameDurationOnPhone: true,
      },
    },
    android: {
      package: "com.elinez.skilled4uapp",
      ...(googleServicesFile ? { googleServicesFile } : {}),
      adaptiveIcon: {
        backgroundColor: "#EDF5FF",
        foregroundImage: "./assets/images/icon.png",
      },
      predictiveBackGestureEnabled: false,
    },
    web: {
      output: "static",
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash.png",
          imageWidth: 260,
          resizeMode: "contain",
          backgroundColor: "#F4FAFF",
          dark: {
            backgroundColor: "#F4FAFF",
          },
        },
      ],
      [
        "expo-location",
        {
          "locationAlwaysAndWhenInUsePermission": "Allow Skilled4U to use your location to find nearby artisans."
        }
      ],
      "expo-image",
      "expo-audio",
      "expo-secure-store",
      "expo-web-browser",
      [
        "expo-notifications",
        {
          icon: "./assets/images/icon.png",
          color: "#1664F6",
        },
      ],
      [
        "expo-build-properties",
        {
          android: {
            minSdkVersion: 24,
          },
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: false,
    },
    extra: {
      eas: {
        projectId: "d60efe8c-c20d-498d-9118-8048df43b298"
      },
    },
  },
};
