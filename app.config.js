const BLUETOOTH_REASON =
  'MyRep utilise le Bluetooth pour se connecter à votre boîtier et compter automatiquement vos répétitions.';

export default {
  expo: {
    name: 'MyRep',
    slug: 'myrep-fitness-tracker',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    // Schéma d'URL de l'application (liens de réinitialisation du mot de passe, etc.).
    // À déclarer dans Supabase : Authentication > URL Configuration > Redirect URLs.
    scheme: 'myrep',
    userInterfaceStyle: 'light',
    splash: {
      image: './assets/images/splash.png',
      resizeMode: 'contain',
      backgroundColor: '#648564',
    },
    assetBundlePatterns: ['**/*'],
    ios: {
      supportsTablet: false,
      bundleIdentifier: 'com.myrep.fitnessapp',
      infoPlist: {
        NSBluetoothAlwaysUsageDescription: BLUETOOTH_REASON,
        NSBluetoothPeripheralUsageDescription: BLUETOOTH_REASON,
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: './assets/images/adaptive-icon.png',
        backgroundColor: '#ffffff',
      },
      package: 'com.myrep.fitnessapp',
    },
    web: {
      bundler: 'metro',
      output: 'single',
      favicon: './assets/images/favicon.png',
    },
    plugins: [
      'expo-router',
      'expo-font',
      [
        'react-native-ble-plx',
        {
          // Le boîtier n'est utilisé qu'application ouverte, pendant une séance.
          isBackgroundEnabled: false,
          modes: [],
          bluetoothAlwaysPermission: BLUETOOTH_REASON,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      tsconfigPaths: true,
    },
    extra: {
      router: {
        origin: false,
      },
      eas: {
        projectId: 'efa0cb09-170d-4ef4-a427-14969a478f7d',
      },
    },
  },
};
