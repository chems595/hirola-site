import type { ExpoConfig } from 'expo/config';

/** Nom de travail « Mijoté » : à vérifier (antériorité de marque) avant toute publication. */
const config: ExpoConfig = {
  name: 'Mijoté',
  slug: 'mijote',
  scheme: 'mijote',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: { bundleIdentifier: 'app.mijote.recettes', supportsTablet: true },
  android: {
    package: 'app.mijote.recettes',
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#FFF8F1' },
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/favicon.png' },
  plugins: [
    'expo-router',
    'expo-localization',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 160,
        backgroundColor: '#FFF8F1',
        dark: { image: './assets/splash-icon.png', backgroundColor: '#151210' },
      },
    ],
  ],
  experiments: { typedRoutes: false },
};

export default config;
