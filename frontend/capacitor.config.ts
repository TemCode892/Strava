import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.stravacoins.app",
  appName: "StravaCoins",
  webDir: "out",
  android: {
    useLegacyBridge: true,
  },
};

export default config;
