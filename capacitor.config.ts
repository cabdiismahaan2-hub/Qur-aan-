import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.albayan.holyquran',
  appName: 'Al-Bayan Holy Quran',
  webDir: 'dist',
  server: {
    // The Android shell loads the live Al-Bayan site/API hosted on Railway.
    // This keeps web and Android on the same production backend.
    url: 'https://quran-api-production-6a8737a7.up.railway.app',
    cleartext: false,
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
