import type { ExpoConfig } from 'expo/config';

/**
 * Configuration Expo. Aucune clé secrète ici : seules des valeurs PUBLIQUES (EXPO_PUBLIC_*)
 * sont embarquées dans l'application. Les clés fournisseurs restent côté backend.
 */
const APP_ENV = process.env.APP_ENV ?? 'development';
const IS_PROD = APP_ENV === 'production';

const config: ExpoConfig = {
  name: IS_PROD ? 'Projet Football' : `Projet Football (${APP_ENV})`,
  slug: 'projet-football',
  scheme: 'projetfootball',
  version: '0.1.0',
  orientation: 'default',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  // Nouvelle architecture RN (par défaut depuis SDK 53+).
  ios: {
    bundleIdentifier: IS_PROD ? 'com.projetfootball.app' : `com.projetfootball.app.${APP_ENV}`,
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      // Pas de suivi publicitaire : aucune demande ATT.
      ITSAppUsesNonExemptEncryption: false,
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyCollectedDataTypes: [],
      NSPrivacyAccessedAPITypes: [
        // AsyncStorage / préférences utilisateur
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
          NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
        },
      ],
    },
  },
  android: {
    package: IS_PROD
      ? 'com.projetfootball.app'
      : `com.projetfootball.app.${APP_ENV.replace(/[^a-z]/g, '')}`,
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#07090D' },
    // Permissions minimales : notifications uniquement (aucune localisation, contacts, etc.).
    permissions: ['POST_NOTIFICATIONS'],
    blockedPermissions: [
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.READ_CONTACTS',
      'android.permission.RECORD_AUDIO',
      'com.google.android.gms.permission.AD_ID',
    ],
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-localization',
    'expo-secure-store',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 180,
        resizeMode: 'contain',
        backgroundColor: '#F4F5F1',
        dark: { image: './assets/splash-icon.png', backgroundColor: '#07090D' },
      },
    ],
    ['expo-notifications', { color: '#C6FF3D', defaultChannel: 'match-events' }],
    ['expo-font', {}],
    [
      // Publicité AdMob : identifiants d'APPLICATION publics. Par défaut, identifiants de TEST
      // officiels de Google ; les vrais identifiants viennent des variables d'environnement EAS.
      'react-native-google-mobile-ads',
      {
        androidAppId: process.env.ADMOB_ANDROID_APP_ID ?? 'ca-app-pub-3940256099942544~3347511713',
        iosAppId: process.env.ADMOB_IOS_APP_ID ?? 'ca-app-pub-3940256099942544~1458002511',
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: {
    appEnv: APP_ENV,
    // Absent en développement : l'app réutilise l'adresse de l'ordinateur qui sert Expo (voir src/lib/config.ts).
    ...(process.env.EXPO_PUBLIC_API_URL && process.env.EXPO_PUBLIC_API_URL !== 'same-origin'
      ? { apiUrl: process.env.EXPO_PUBLIC_API_URL }
      : {}),
    // Renseigné par `eas init` (identifiant de projet EAS, non secret).
    eas: { projectId: process.env.EAS_PROJECT_ID },
  },
};

export default config;
